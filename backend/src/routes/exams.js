import { Router } from "express";
import { body, validationResult } from "express-validator";
import { Exam, Hall, User, SeatingAssignment, Notification, AuditLog } from "../models/index.js";
import { protect, allow } from "../middleware/auth.js";
const router=Router();
const admin= ["admin"];
const validate=(req,res,next)=>{const e=validationResult(req);if(!e.isEmpty())return res.status(400).json({message:e.array()[0].msg});next();};
const overlaps=(a,b)=>a.startTime<b.endTime&&b.startTime<a.endTime;

router.get("/exams",protect,async(req,res,next)=>{try{res.json(await Exam.find().sort({examDate:1,startTime:1}));}catch(e){next(e);}});
router.post("/exams",protect,allow(...admin),[body("title").trim().notEmpty(),body("subject").trim().notEmpty(),body("examDate").isISO8601(),body("startTime").matches(/^([01]\d|2[0-3]):[0-5]\d$/),body("endTime").matches(/^([01]\d|2[0-3]):[0-5]\d$/)],validate,async(req,res,next)=>{try{
 if(req.body.endTime<=req.body.startTime)return res.status(400).json({message:"End time must be after start time"});
 const exam=new Exam({...req.body,departments:(req.body.departments||[]).map(x=>String(x).trim()).filter(Boolean)});await exam.save();await AuditLog.create({actor:req.user._id,action:"EXAM_CREATED",details:{title:exam.title,subject:exam.subject}});res.status(201).json(exam);
}catch(e){next(e);}});
router.delete("/exams/:id",protect,allow(...admin),async(req,res,next)=>{try{await SeatingAssignment.deleteMany({exam:req.params.id});await Exam.findByIdAndDelete(req.params.id);res.json({message:"Examination and its seating assignments deleted"});}catch(e){next(e);}});

router.get("/halls",protect,async(req,res,next)=>{try{res.json(await Hall.find({active:true}).sort({building:1,name:1}));}catch(e){next(e);}});
router.post("/halls",protect,allow(...admin),[body("building").trim().notEmpty(),body("name").trim().notEmpty(),body("capacity").isInt({min:1})],validate,async(req,res,next)=>{try{const hall=await Hall.create({building:req.body.building,name:req.body.name,capacity:Number(req.body.capacity),rows:Number(req.body.rows)||0,columns:Number(req.body.columns)||0});res.status(201).json(hall);}catch(e){next(e);}});
router.delete("/halls/:id",protect,allow(...admin),async(req,res,next)=>{try{await Hall.findByIdAndUpdate(req.params.id,{active:false});res.json({message:"Hall archived"});}catch(e){next(e);}});

router.get("/students",protect,allow(...admin),async(req,res,next)=>{try{res.json(await User.find({role:"student"}).select("name email phone department rollNumber").sort({department:1,rollNumber:1}));}catch(e){next(e);}});
router.get("/seating/:examId",protect,async(req,res,next)=>{try{const q={exam:req.params.examId};if(req.user.role==="student")q.student=req.user._id;res.json(await SeatingAssignment.find(q).populate("student","name email rollNumber department").populate("hall","name building capacity").populate("exam","title subject examDate startTime endTime").sort({department:1,hall:1,seatNumber:1}));}catch(e){next(e);}});
router.post("/seating/:examId/generate",protect,allow(...admin),async(req,res,next)=>{try{
 const exam=await Exam.findById(req.params.examId);if(!exam)return res.status(404).json({message:"Examination not found"});
 const filter={role:"student",department:{$exists:true,$ne:""}};if(exam.departments?.length)filter.department={$in:exam.departments};
 const students=await User.find(filter).sort({department:1,rollNumber:1,name:1});if(!students.length)return res.status(400).json({message:"No registered students found for the selected departments"});
 const halls=await Hall.find({active:true}).sort({building:1,name:1});if(!halls.length)return res.status(400).json({message:"Add at least one active examination hall first"});
 const totalCapacity=halls.reduce((n,h)=>n+h.capacity,0);if(students.length>totalCapacity)return res.status(400).json({message:`Not enough hall capacity. ${students.length} students require seats, but only ${totalCapacity} are available.`});
 const conflicts=await SeatingAssignment.find({student:{$in:students.map(s=>s._id)}}).populate("exam");const conflictIds=new Set();for(const old of conflicts){if(old.exam&&String(old.exam._id)!==String(exam._id)&&String(old.exam.examDate).slice(0,10)===String(exam.examDate).slice(0,10)&&overlaps(old.exam,exam))conflictIds.add(String(old.student));}
 const eligible=students.filter(s=>!conflictIds.has(String(s._id)));if(!eligible.length)return res.status(400).json({message:"All selected students have overlapping examination schedules."});
 // Keep each department in its own hall allocation group; never mix departments in one hall.
 const groups=new Map();for(const s of eligible){const key=s.department||"UNASSIGNED";if(!groups.has(key))groups.set(key,[]);groups.get(key).push(s);}
 const allocations=[];let hallIndex=0,remaining=0,seat=1,currentHall=null;
 for(const [department,group] of groups){let offset=0;while(offset<group.length){if(!currentHall||remaining===0){if(hallIndex>=halls.length)return res.status(400).json({message:"Not enough separate halls to keep every department separate. Add more halls."});currentHall=halls[hallIndex++];remaining=currentHall.capacity;seat=1;}
 const take=Math.min(remaining,group.length-offset);for(let i=0;i<take;i++){const student=group[offset+i];const seatNumber=`${currentHall.name}-${String(seat).padStart(3,"0")}`;allocations.push({exam:exam._id,student:student._id,hall:currentHall._id,building:currentHall.building,department,seatNumber});seat++;}offset+=take;remaining-=take;
 // Do not place a different department in a partially filled hall.
 if(offset>=group.length&&remaining>0){currentHall=null;remaining=0;}
 }}
 await SeatingAssignment.deleteMany({exam:exam._id});const saved=await SeatingAssignment.insertMany(allocations);await Notification.insertMany(saved.map(a=>({user:a.student,title:"Examination seat allocated",message:`${exam.title} (${exam.subject}): ${a.building}, ${a.hall?"hall":"hall"}, seat ${a.seatNumber}.`})));
 await AuditLog.create({actor:req.user._id,action:"SEATING_GENERATED",details:{exam:String(exam._id),assigned:saved.length,conflicts:conflictIds.size}});
 res.json({message:"Seating arrangement generated department-wise",assigned:saved.length,skippedConflicts:conflictIds.size,assignments:await SeatingAssignment.find({exam:exam._id}).populate("student","name rollNumber department").populate("hall","name building").sort({department:1,seatNumber:1})});
}catch(e){next(e);}});
router.get("/seating/:examId/export",protect,allow(...admin),async(req,res,next)=>{try{const rows=await SeatingAssignment.find({exam:req.params.examId}).populate("student","name rollNumber department").populate("hall","name building").sort({building:1,"hall.name":1,seatNumber:1});const csv=["Student,Roll Number,Department,Building,Hall,Seat Number",...rows.map(x=>[x.student?.name,x.student?.rollNumber,x.department,x.building,x.hall?.name,x.seatNumber].map(v=>`"${String(v??"").replaceAll('"','""')}"`).join(","))];res.type("text/csv").attachment("examination-seating-plan.csv").send(csv.join("\n"));}catch(e){next(e);}});
router.get("/exam-dashboard",protect,allow(...admin),async(req,res,next)=>{try{const [students,exams,halls,assignments]=await Promise.all([User.countDocuments({role:"student"}),Exam.countDocuments(),Hall.countDocuments({active:true}),SeatingAssignment.countDocuments()]);res.json({students,exams,halls,assignments});}catch(e){next(e);}});
export default router;
