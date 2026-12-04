import mongoose from 'mongoose';

const videoViewSchema = new mongoose.Schema(
  {
    videoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Video',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    lastViewedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { timestamps: true }
);

videoViewSchema.index({ videoId: 1, userId: 1 }, { unique: true });

const VideoView = mongoose.model('VideoView', videoViewSchema);
export default VideoView;

