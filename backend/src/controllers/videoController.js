import Video from '../models/Video.js';
import Comment from '../models/Comment.js';
import Report from '../models/Report.js';
import { validateVideoInput } from '../validators/videoValidator.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { checkContentModeration } from '../utils/contentModeration.js';

// @desc    Get all videos (with search, category, teacher filtering)
// @route   GET /api/videos
// @access  Private / Public
export const getVideos = async (req, res, next) => {
  try {
    const { category, subcategory, search, teacherId, user_id, status } = req.query;
    const query = {};

    if (category && category !== 'All' && category !== 'all') {
      query.category = category;
    }

    if (subcategory && subcategory !== 'All' && subcategory !== 'all') {
      query.subcategory = subcategory;
    }

    const tId = teacherId || user_id;
    if (tId) {
      query.teacher = tId;
    }

    if (status) {
      query.status = status;
    }

    if (search) {
      const safeSearch = escapeRegex(search);
      query.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { description: { $regex: safeSearch, $options: 'i' } },
        { topic: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const videos = await Video.find(query)
      .populate('teacher', 'name email profileImage')
      .sort({ createdAt: -1 });

    // Format for dual compatibility
    const formatted = videos.map((v) => {
      const obj = v.toObject({ virtuals: true });
      return {
        ...obj,
        id: v._id,
        video_id: v._id,
        user_id: v.teacher?._id || v.teacher,
      };
    });

    return sendSuccess(res, 200, 'Videos retrieved', formatted);
  } catch (error) {
    next(error);
  }
};

// @desc    Get single video by ID (read-only; views are tracked via POST /api/videos/:id/view)
// @route   GET /api/videos/:id
// @access  Private
export const getVideoById = async (req, res, next) => {
  try {
    const video = await Video.findById(req.params.id).populate('teacher', 'name email profileImage');
    if (!video) {
      return sendError(res, 404, 'Video not found');
    }

    const obj = video.toObject({ virtuals: true });
    return sendSuccess(res, 200, 'Video retrieved', {
      ...obj,
      id: video._id,
      video_id: video._id,
      user_id: video.teacher?._id || video.teacher,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Register a qualifying playback-based video view
// @route   POST /api/videos/:id/view
// @access  Private
export const registerVideoView = async (req, res, next) => {
  try {
    const existingVideo = await Video.findById(req.params.id);
    if (!existingVideo) {
      return sendError(res, 404, 'Video not found');
    }

    if (req.user.role !== 'learner') {
      return sendSuccess(res, 200, 'Preview views are not counted', {
        views: existingVideo.views,
        counted: false,
      });
    }

    const updated = await Video.findByIdAndUpdate(
      existingVideo._id,
      { $inc: { views: 1 } },
      { new: true }
    );

    return sendSuccess(res, 200, 'Video view counted', {
      views: updated.views,
      counted: true,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new video
// @route   POST /api/videos
// @access  Private (Teacher or Admin)
export const createVideo = async (req, res, next) => {
  try {
    const { isValid, errors } = validateVideoInput(req.body);
    if (!isValid) {
      return sendError(res, 400, errors.join(', '));
    }

    const title = req.body.title || req.body.video_title;
    const description = req.body.description || req.body.video_description || '';
    const videoUrl = req.body.videoUrl || req.body.VideoURL;
    const thumbnailUrl = req.body.thumbnailUrl || req.body.ThumbnailURL || '';
    const category = req.body.category;
    const subcategory = req.body.subcategory || req.body.subCategory || '';
    const topic = req.body.topic || '';
    const duration = req.body.duration || '0:00';

    const moderation = await checkContentModeration([title, description, topic]);
    if (moderation.isInappropriate) {
      return sendError(res, 400, moderation.message);
    }

    const video = await Video.create({
      title,
      description,
      videoUrl,
      thumbnailUrl,
      teacher: req.user._id,
      teacherName: req.user.name,
      teacherEmail: req.user.email,
      category,
      subcategory,
      topic,
      duration,
      status: req.body.status || 'Active',
    });

    const obj = video.toObject({ virtuals: true });
    return sendSuccess(res, 201, 'Video created successfully', {
      ...obj,
      id: video._id,
      video_id: video._id,
      user_id: req.user._id,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update video metadata
// @route   PUT /api/videos/:id
// @access  Private (Owner Teacher or Admin)
export const updateVideo = async (req, res, next) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) {
      return sendError(res, 404, 'Video not found');
    }

    // Check ownership
    if (req.user.role !== 'admin' && video.teacher.toString() !== req.user._id.toString()) {
      return sendError(res, 403, 'Not authorized to update this video');
    }

    const {
      title,
      video_title,
      description,
      video_description,
      videoUrl,
      VideoURL,
      thumbnailUrl,
      ThumbnailURL,
      category,
      subcategory,
      subCategory,
      topic,
      duration,
      status,
    } = req.body;

    if (title || video_title) video.title = title || video_title;
    if (description !== undefined || video_description !== undefined) {
      video.description = description !== undefined ? description : video_description;
    }
    if (videoUrl || VideoURL) video.videoUrl = videoUrl || VideoURL;
    if (thumbnailUrl || ThumbnailURL) video.thumbnailUrl = thumbnailUrl || ThumbnailURL;
    if (category) video.category = category;
    if (subcategory !== undefined || subCategory !== undefined) {
      video.subcategory = subcategory !== undefined ? subcategory : subCategory;
    }
    if (topic !== undefined) video.topic = topic;
    if (duration !== undefined) video.duration = duration;
    if (status !== undefined) video.status = status;

    const moderation = await checkContentModeration([video.title, video.description, video.topic]);
    if (moderation.isInappropriate) {
      return sendError(res, 400, moderation.message);
    }

    await video.save();

    const obj = video.toObject({ virtuals: true });
    return sendSuccess(res, 200, 'Video updated successfully', {
      ...obj,
      id: video._id,
      video_id: video._id,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete video
// @route   DELETE /api/videos/:id
// @access  Private (Owner Teacher or Admin)
export const deleteVideo = async (req, res, next) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) {
      return sendError(res, 404, 'Video not found');
    }

    if (req.user.role !== 'admin' && video.teacher.toString() !== req.user._id.toString()) {
      return sendError(res, 403, 'Not authorized to delete this video');
    }

    await Video.findByIdAndDelete(req.params.id);
    // Cleanup cascade
    await Comment.deleteMany({ videoId: req.params.id });
    await Report.deleteMany({ videoId: req.params.id });

    return sendSuccess(res, 200, 'Video and associated comments deleted successfully');
  } catch (error) {
    next(error);
  }
};

// @desc    Like or Unlike a video (atomic to prevent duplicate likes under concurrency)
// @route   POST /api/videos/:id/like
// @access  Private
export const toggleLikeVideo = async (req, res, next) => {
  try {
    const videoId = req.params.id;
    const userId = req.user._id;
    const userEmail = req.user.email;

    // Attempt atomic unlike first if user already liked
    let updated = await Video.findOneAndUpdate(
      {
        _id: videoId,
        $or: [{ 'likedUsers.userId': userId }, { 'likedUsers.email': userEmail }],
      },
      {
        $pull: { likedUsers: { $or: [{ userId }, { email: userEmail }] } },
        $inc: { likeCount: -1 },
      },
      { new: true }
    );

    let isLiked = false;

    if (!updated) {
      // User has not liked yet -> attempt atomic like
      updated = await Video.findOneAndUpdate(
        {
          _id: videoId,
          'likedUsers.userId': { $ne: userId },
          'likedUsers.email': { $ne: userEmail },
        },
        {
          $push: { likedUsers: { userId, email: userEmail } },
          $inc: { likeCount: 1 },
        },
        { new: true }
      );

      if (!updated) {
        const current = await Video.findById(videoId);
        if (!current) {
          return sendError(res, 404, 'Video not found');
        }
        updated = current;
        isLiked = current.likedUsers.some(
          (u) =>
            (u.userId && u.userId.toString() === userId.toString()) ||
            u.email === userEmail
        );
      } else {
        isLiked = true;
      }
    } else if (updated.likeCount < 0) {
      updated.likeCount = Math.max(0, updated.likedUsers.length);
      await updated.save();
    }

    return sendSuccess(res, 200, isLiked ? 'Video liked' : 'Video unliked', {
      likeCount: updated.likeCount,
      like_count: updated.likeCount,
      isLiked,
      likedUsers: updated.likedUsers,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Rate a video (1 - 5 integer stars)
// @route   POST /api/videos/:id/rate
// @access  Private
export const rateVideo = async (req, res, next) => {
  try {
    const ratingValue = Number(req.body.rating);
    if (!Number.isInteger(ratingValue) || ratingValue < 1 || ratingValue > 5) {
      return sendError(res, 400, 'Rating must be a whole number between 1 and 5');
    }

    const video = await Video.findById(req.params.id);
    if (!video) {
      return sendError(res, 404, 'Video not found');
    }

    const userId = req.user._id.toString();
    const existingIndex = video.ratings.findIndex(
      (r) => (r.userId && r.userId.toString() === userId) || r.email === req.user.email
    );

    if (existingIndex > -1) {
      video.ratings[existingIndex].rating = ratingValue;
      video.ratings[existingIndex].createdAt = new Date();
    } else {
      video.ratings.push({
        userId: req.user._id,
        email: req.user.email,
        rating: ratingValue,
        createdAt: new Date(),
      });
    }

    const sum = video.ratings.reduce((acc, curr) => acc + curr.rating, 0);
    video.averageRating = Number((sum / video.ratings.length).toFixed(1));

    await video.save();

    return sendSuccess(res, 200, 'Rating submitted successfully', {
      averageRating: video.averageRating,
      average_rating: video.averageRating,
      totalRatings: video.ratings.length,
      ratings: video.ratings,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Report a video
// @route   POST /api/videos/:id/report
// @access  Private
export const reportVideo = async (req, res, next) => {
  try {
    const { reason } = req.body;
    if (!reason || reason.trim() === '') {
      return sendError(res, 400, 'Report reason is required');
    }

    const video = await Video.findById(req.params.id);
    if (!video) {
      return sendError(res, 404, 'Video not found');
    }

    const report = await Report.create({
      videoId: video._id,
      userId: req.user._id,
      email: req.user.email,
      reason,
    });

    video.reportCount += 1;
    await video.save();

    return sendSuccess(res, 201, 'Video reported successfully', report);
  } catch (error) {
    next(error);
  }
};

// @desc    Get reports for a specific video
// @route   GET /api/videos/:id/reports
// @access  Private (Owner Teacher or Admin)
export const getVideoReports = async (req, res, next) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) {
      return sendError(res, 404, 'Video not found');
    }

    if (req.user.role !== 'admin' && video.teacher.toString() !== req.user._id.toString()) {
      return sendError(res, 403, 'Not authorized to view reports for this video');
    }

    const reports = await Report.find({ videoId: video._id })
      .populate('userId', 'name email')
      .sort({ createdAt: -1 });

    const formatted = reports.map((r) => ({
      ...r.toObject(),
      id: r._id,
    }));

    return sendSuccess(res, 200, 'Video reports retrieved', formatted);
  } catch (error) {
    next(error);
  }
};

// @desc    Get all reports across all videos (Admin only)
// @route   GET /api/reports
// @access  Private (Admin)
export const getAllReports = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && ['Pending', 'Reviewed', 'Dismissed'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.videoId) {
      filter.videoId = req.query.videoId;
    }

    const reports = await Report.find(filter)
      .populate('userId', 'name email')
      .populate('videoId', 'title teacherName teacherEmail status reportCount')
      .sort({ createdAt: -1 });

    const formatted = reports.map((r) => ({
      ...r.toObject(),
      id: r._id,
    }));

    return sendSuccess(res, 200, 'All reports retrieved', formatted);
  } catch (error) {
    next(error);
  }
};

// @desc    Update report status (Admin only)
// @route   PATCH /api/reports/:id
// @access  Private (Admin)
export const updateReportStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['Pending', 'Reviewed', 'Dismissed'].includes(status)) {
      return sendError(res, 400, 'Status must be Pending, Reviewed, or Dismissed');
    }

    const report = await Report.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!report) {
      return sendError(res, 404, 'Report not found');
    }

    return sendSuccess(res, 200, 'Report status updated', {
      ...report.toObject(),
      id: report._id,
    });
  } catch (error) {
    next(error);
  }
};
