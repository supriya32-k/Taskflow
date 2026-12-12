import mongoose from 'mongoose';

const teamMemberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Team member name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Team member email is required'],
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    role: {
      type: String,
      trim: true,
      default: 'Member',
      maxlength: [100, 'Role cannot exceed 100 characters'],
    },
  },
  {
    timestamps: true,
  }
);

teamMemberSchema.index({ userId: 1, email: 1 }, { unique: true });

export const TeamMember = mongoose.model('TeamMember', teamMemberSchema);
