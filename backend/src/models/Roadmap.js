import mongoose from 'mongoose';

const roadmapSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    userEmail: {
      type: String,
      default: '',
    },
    userName: {
      type: String,
      default: '',
    },
    title: {
      type: String,
      default: 'Learning Roadmap',
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    topic: {
      type: String,
      required: [true, 'Topic is required'],
      trim: true,
      maxlength: [200, 'Topic cannot exceed 200 characters'],
    },
    duration: {
      type: String,
      default: '4 weeks',
      maxlength: [50, 'Duration cannot exceed 50 characters'],
    },
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    roadmap: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    completedSteps: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

const Roadmap = mongoose.model('Roadmap', roadmapSchema);
export default Roadmap;
