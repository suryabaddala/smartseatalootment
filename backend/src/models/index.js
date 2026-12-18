import mongoose from "mongoose";
const { Schema, model } = mongoose;

const userSchema = new Schema({
  name:{type:String,required:true,trim:true,maxlength:100},
  email:{type:String,required:true,unique:true,lowercase:true,trim:true},
  password:{type:String,required:true,select:false},
  role:{type:String,enum:["admin","student"],default:"student"},
  phone:{type:String,trim:true},
  department:{type:String,trim:true,uppercase:true},
  rollNumber:{type:String,trim:true,uppercase:true}
},{timestamps:true});
userSchema.index({department:1,rollNumber:1},{unique:true,sparse:true});

const notificationSchema = new Schema({
  user:{type:Schema.Types.ObjectId,ref:"User",required:true},
  title:{type:String,required:true},message:{type:String,required:true},read:{type:Boolean,default:false}
},{timestamps:true});

const auditSchema = new Schema({actor:{type:Schema.Types.ObjectId,ref:"User"},action:String,details:Schema.Types.Mixed},{timestamps:true});

const examSchema = new Schema({
  title:{type:String,required:true,trim:true},
  subject:{type:String,required:true,trim:true},
  examDate:{type:Date,required:true},
  startTime:{type:String,required:true},
  endTime:{type:String,required:true},
  departments:[{type:String,trim:true,uppercase:true}],
  status:{type:String,enum:["scheduled","published","completed"],default:"scheduled"}
},{timestamps:true});
examSchema.index({title:1,subject:1,examDate:1,startTime:1},{unique:true});

const hallSchema = new Schema({
  building:{type:String,required:true,trim:true},
  name:{type:String,required:true,trim:true},
  capacity:{type:Number,required:true,min:1},
  rows:{type:Number,default:0,min:0},
  columns:{type:Number,default:0,min:0},
  active:{type:Boolean,default:true}
},{timestamps:true});
hallSchema.index({building:1,name:1},{unique:true});

const seatingAssignmentSchema = new Schema({
  exam:{type:Schema.Types.ObjectId,ref:"Exam",required:true},
  student:{type:Schema.Types.ObjectId,ref:"User",required:true},
  hall:{type:Schema.Types.ObjectId,ref:"Hall",required:true},
  building:{type:String,required:true},department:{type:String,required:true},seatNumber:{type:String,required:true},
  row:{type:Number,default:0},column:{type:Number,default:0}
},{timestamps:true});
seatingAssignmentSchema.index({exam:1,student:1},{unique:true});
seatingAssignmentSchema.index({exam:1,hall:1,seatNumber:1},{unique:true});

export const User=model("User",userSchema);
export const Notification=model("Notification",notificationSchema);
export const AuditLog=model("AuditLog",auditSchema);
export const Exam=model("Exam",examSchema);
export const Hall=model("Hall",hallSchema);
export const SeatingAssignment=model("SeatingAssignment",seatingAssignmentSchema);
