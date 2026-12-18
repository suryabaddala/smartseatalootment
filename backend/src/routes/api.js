import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { body, validationResult } from "express-validator";
import { User, Notification } from "../models/index.js";
import { protect } from "../middleware/auth.js";
const router=Router();
const issue=user=>jwt.sign({id:user._id,role:user.role},process.env.JWT_SECRET,{expiresIn:"8h"});
const clean=u=>({id:u._id,name:u.name,email:u.email,role:u.role,department:u.department,rollNumber:u.rollNumber,phone:u.phone});
const validate=(req,res,next)=>{const errors=validationResult(req);if(!errors.isEmpty())return res.status(400).json({message:errors.array()[0].msg});next();};

router.post("/auth/register",[
 body("name").trim().notEmpty().withMessage("Name is required"),
 body("email").isEmail().withMessage("Enter a valid email address").normalizeEmail(),
 body("password").isLength({min:8,max:72}).withMessage("Password must be 8 to 72 characters"),
 body("role").isIn(["student","admin"]).withMessage("Only Student and Admin registration are available")
],validate,async(req,res,next)=>{try{
 const {name,email,password,phone,department,rollNumber,role,registrationCode}=req.body;
 if(role==="student"&&(!String(department||"").trim()||!String(rollNumber||"").trim()))return res.status(400).json({message:"Department and roll number are required for student registration"});
 if(role==="admin"){
  const expected=String(process.env.STAFF_REGISTRATION_CODE||"");const supplied=String(registrationCode||"");
  const a=Buffer.from(expected);const b=Buffer.from(supplied);
  if(!expected||a.length!==b.length||!timingSafeEqual(a,b))return res.status(403).json({message:"A valid Admin registration code is required"});
 }
 if(await User.findOne({email}))return res.status(409).json({message:"Email already registered"});
 const user=await User.create({name,email,password:await bcrypt.hash(password,12),phone,department,rollNumber,role});
 await Notification.create({user:user._id,title:"Welcome",message:`Your ${role} account has been created.`});
 res.status(201).json({token:issue(user),user:clean(user)});
}catch(error){next(error);}});

router.post("/auth/login",[body("email").isEmail().withMessage("Enter a valid email address").normalizeEmail(),body("password").notEmpty().withMessage("Password is required"),body("role").isIn(["student","admin"]).withMessage("Select Student or Admin")],validate,async(req,res,next)=>{try{
 const email=String(req.body.email).toLowerCase().trim();const password=String(req.body.password);const role=String(req.body.role);
 const user=await User.findOne({email}).select("+password");
 if(!user||!(await bcrypt.compare(password,user.password)))return res.status(401).json({message:"Invalid email or password"});
 if(user.role!==role)return res.status(403).json({message:`This account belongs to the ${user.role} module. Select the correct module.`});
 res.json({token:issue(user),user:clean(user)});
}catch(error){next(error);}});
router.get("/auth/me",protect,(req,res)=>res.json({user:clean(req.user)}));
export default router;
