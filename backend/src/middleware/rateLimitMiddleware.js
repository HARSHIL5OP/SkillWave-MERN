const buckets = new Map();

export const createRateLimiter = ({
  windowMs = 60 * 1000,
  max = 20,
  message = 'Too many requests, please try again later.',
} = {}) => {
  return (req, res, next) => {
    const key = req.user?._id?.toString() || req.ip || 'anonymous';
    const now = Date.now();
    const windowStart = now - windowMs;

    const timestamps = (buckets.get(key) || []).filter((ts) => ts > windowStart);

    if (timestamps.length >= max) {
      const oldest = timestamps[0] || now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        message,
      });
    }

    timestamps.push(now);
    buckets.set(key, timestamps);
    next();
  };
};

export const clearRateLimits = () => {
  buckets.clear();
};
