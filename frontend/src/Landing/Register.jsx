import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, User, Mail, Phone, Lock, GraduationCap, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { checkTextToxicity } from "../utils/toxicityFilter";

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const { register } = useAuth();

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.name.trim()) {
      setError("Full name is required");
      return;
    }
    if (!formData.email.trim()) {
      setError("Email address is required");
      return;
    }
    if (formData.password.length < 6) {
      setError("Password must be at least 6 characters long");
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setIsLoading(true);
    try {
      const toxicityCheck = await checkTextToxicity(formData.name);
      if (toxicityCheck.isToxic) {
        setError(toxicityCheck.message);
        setIsLoading(false);
        return;
      }

      const registeredUser = await register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        phone: formData.phone.trim(),
        role: "learner",
      });

      if (registeredUser.role === "teacher") {
        navigate("/teacher/dashboard", { replace: true });
      } else if (registeredUser.role === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/learner/videos", { replace: true });
      }
    } catch (err) {
      console.error("Registration Error:", err);
      const errMsg =
        err.response?.data?.message || err.message || "Failed to register. Please try again.";
      setError(errMsg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-violet-900 flex items-center justify-center p-4 relative overflow-hidden">
      <button
        onClick={() => navigate("/home")}
        className="absolute top-4 left-4 z-20 flex items-center gap-2 text-white/80 hover:text-white transition-colors duration-300"
      >
        <ArrowLeft className="h-5 w-5" />
        <span className="hidden sm:inline">Back to Home</span>
      </button>

      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-blue-400 rounded-full mix-blend-screen filter blur-3xl opacity-10"></div>
        <div className="absolute top-1/3 right-1/4 w-72 h-72 bg-purple-500 rounded-full mix-blend-screen filter blur-3xl opacity-10"></div>
        <div className="absolute bottom-1/4 right-1/3 w-80 h-80 bg-violet-600 rounded-full mix-blend-screen filter blur-3xl opacity-10"></div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md relative z-10 my-8"
      >
        <div className="bg-white/10 backdrop-blur-lg rounded-3xl shadow-2xl overflow-hidden border border-white/20">
          <div className="relative py-7 px-6 bg-gradient-to-r from-indigo-500 to-purple-600 text-center">
            <h1 className="text-3xl font-bold text-white tracking-tight">Create Account</h1>
            <p className="text-white/90 mt-1.5 text-sm">
              Join SkillWave and start learning today
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-white text-xs font-medium border border-white/20">
              <GraduationCap className="h-3.5 w-3.5" />
              <span>Default Role: Learner</span>
            </div>
          </div>

          <div className="p-7">
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="bg-red-400/20 text-red-100 p-3.5 rounded-lg text-sm border border-red-400/30">
                  {error}
                </div>
              )}

              {/* Full Name */}
              <div>
                <label htmlFor="reg-name" className="block text-sm font-medium text-white/80 mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => handleChange("name", e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-white/5 text-white border border-white/10 rounded-lg text-sm placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-white/25"
                    placeholder="Enter your full name"
                  />
                  <User className="h-4 w-4 text-white/40 absolute left-3 top-3 pointer-events-none" />
                </div>
              </div>

              {/* Email */}
              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-white/80 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-white/5 text-white border border-white/10 rounded-lg text-sm placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-white/25"
                    placeholder="you@example.com"
                  />
                  <Mail className="h-4 w-4 text-white/40 absolute left-3 top-3 pointer-events-none" />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label htmlFor="reg-phone" className="block text-sm font-medium text-white/80 mb-1">
                  Phone Number <span className="text-white/40 text-xs">(Optional)</span>
                </label>
                <div className="relative">
                  <input
                    id="reg-phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => handleChange("phone", e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-white/5 text-white border border-white/10 rounded-lg text-sm placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-white/25"
                    placeholder="Enter phone number"
                  />
                  <Phone className="h-4 w-4 text-white/40 absolute left-3 top-3 pointer-events-none" />
                </div>
              </div>

              {/* Password */}
              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-white/80 mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    required
                    value={formData.password}
                    onChange={(e) => handleChange("password", e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 bg-white/5 text-white border border-white/10 rounded-lg text-sm placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-white/25"
                    placeholder="At least 6 characters"
                  />
                  <Lock className="h-4 w-4 text-white/40 absolute left-3 top-3 pointer-events-none" />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-white/60 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label htmlFor="reg-confirm" className="block text-sm font-medium text-white/80 mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    id="reg-confirm"
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    value={formData.confirmPassword}
                    onChange={(e) => handleChange("confirmPassword", e.target.value)}
                    className="w-full pl-10 pr-10 py-2.5 bg-white/5 text-white border border-white/10 rounded-lg text-sm placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-white/25"
                    placeholder="Re-enter password"
                  />
                  <Lock className="h-4 w-4 text-white/40 absolute left-3 top-3 pointer-events-none" />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-2.5 text-white/60 hover:text-white"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <p className="text-xs text-white/60 leading-relaxed">
                Want to teach on SkillWave? After signing up, open your profile and submit a{" "}
                <span className="text-white/90 font-medium">Switch to Teacher</span> request for admin approval.
              </p>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex justify-center items-center gap-2 py-3 px-6 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-medium rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 disabled:opacity-70"
              >
                {isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
                {isLoading ? "Creating account..." : "Register as Learner"}
              </button>
            </form>

            <div className="mt-5 text-center text-white/75 text-sm">
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="text-white font-semibold hover:underline underline-offset-4"
              >
                Sign In
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
