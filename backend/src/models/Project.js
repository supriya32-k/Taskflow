import mongoose from 'mongoose';

export const PROJECT_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
export const PROJECT_STATUSES = ['Planning', 'In Progress', 'On Hold', 'Completed'];

const projectSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: [2, 'Project name must be at least 2 characters'],
      maxlength: [140, 'Project name cannot exceed 140 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    deadline: {
      type: Date,
      default: null,
    },
    priority: {
      type: String,
      enum: {
        values: PROJECT_PRIORITIES,
        message: 'Priority must be one of: Low, Medium, High, Critical',
      },
      default: 'Medium',
    },
    status: {
      type: String,
      enum: {
        values: PROJECT_STATUSES,
        message: 'Status must be one of: Planning, In Progress, On Hold, Completed',
      },
      default: 'Planning',
    },
    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

projectSchema.index({ userId: 1, status: 1 });
projectSchema.index({ userId: 1, deadline: 1 });
projectSchema.index({ userId: 1, createdAt: -1 });

export const Project = mongoose.model('Project', projectSchema);
