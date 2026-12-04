import React, { useEffect, useState } from 'react';
import { Check, X, Clock, GraduationCap, CheckCircle2, XCircle, Mail, Phone } from 'lucide-react';
import { motion } from 'framer-motion';
import { usersAPI } from '../../../api/usersAPI';

export default function TeacherRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('pending');
  const [processingId, setProcessingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const data = await usersAPI.getTeacherRequests();
      setRequests(data || []);
    } catch (err) {
      console.error('Error fetching teacher requests:', err);
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to load teacher requests.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleReview = async (userObj, action) => {
    const uid = userObj.id || userObj._id;
    setProcessingId(uid);
    setFeedback({ type: '', message: '' });

    try {
      const updated = await usersAPI.reviewTeacherRequest(uid, action);
      setRequests((prev) =>
        prev.map((item) =>
          (item.id || item._id) === uid
            ? { ...item, role: updated.role, teacherRequest: updated.teacherRequest }
            : item
        )
      );
      setFeedback({
        type: 'success',
        message:
          action === 'approve'
            ? `${userObj.name} has been approved as a Teacher!`
            : `${userObj.name}'s teacher request was declined.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update request status.',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const pendingCount = requests.filter((r) => r.teacherRequest?.status === 'pending').length;
  const approvedCount = requests.filter((r) => r.teacherRequest?.status === 'approved').length;
  const rejectedCount = requests.filter((r) => r.teacherRequest?.status === 'rejected').length;

  const filteredRequests = requests.filter((r) => {
    if (activeTab === 'all') return true;
    return r.teacherRequest?.status === activeTab;
  });

  const tabs = [
    { key: 'pending', label: `Pending (${pendingCount})` },
    { key: 'approved', label: `Approved (${approvedCount})` },
    { key: 'rejected', label: `Rejected (${rejectedCount})` },
    { key: 'all', label: `All (${requests.length})` },
  ];

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6 bg-gray-50 min-h-screen">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 flex items-center gap-2.5">
            <GraduationCap className="h-8 w-8 text-indigo-600" />
            Teacher Role Requests
          </h1>
          <p className="text-gray-600 mt-1">
            Review learner requests to switch to Teacher access
          </p>
        </div>
      </div>

      {feedback.message && (
        <div
          className={`p-4 rounded-xl border text-sm font-medium ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-green-50 border-green-200 text-green-700'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              activeTab === tab.key
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Request List */}
      {filteredRequests.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
          <GraduationCap className="h-12 w-12 text-gray-300 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-gray-800">
            No {activeTab !== 'all' ? activeTab : ''} teacher requests
          </h3>
          <p className="text-sm text-gray-500 mt-1">
            When learners request to become teachers from their profile, they will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredRequests.map((reqUser) => {
            const uid = reqUser.id || reqUser._id;
            const status = reqUser.teacherRequest?.status || 'pending';
            const avatar =
              reqUser.profileImage ||
              `https://api.dicebear.com/7.x/avatars/svg?seed=${encodeURIComponent(reqUser.email)}`;

            return (
              <motion.div
                key={uid}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={avatar}
                      alt={reqUser.name}
                      className="h-12 w-12 rounded-full object-cover border border-gray-200"
                    />
                    <div>
                      <h3 className="text-base font-semibold text-gray-900">{reqUser.name}</h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 mt-0.5">
                        <span className="flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5" />
                          {reqUser.email}
                        </span>
                        {reqUser.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5" />
                            {reqUser.phone}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1 capitalize ${
                      status === 'pending'
                        ? 'bg-amber-100 text-amber-800'
                        : status === 'approved'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {status === 'pending' && <Clock className="h-3.5 w-3.5" />}
                    {status === 'approved' && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {status === 'rejected' && <XCircle className="h-3.5 w-3.5" />}
                    {status}
                  </span>
                </div>

                {reqUser.teacherRequest?.reason && (
                  <div className="bg-gray-50 border border-gray-100 rounded-xl p-3 text-sm text-gray-700">
                    <span className="text-xs font-semibold text-gray-500 uppercase block mb-1">
                      Teaching Interest / Note
                    </span>
                    {reqUser.teacherRequest.reason}
                  </div>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                  <span className="text-xs text-gray-400">
                    Requested:{' '}
                    {reqUser.teacherRequest?.requestedAt
                      ? new Date(reqUser.teacherRequest.requestedAt).toLocaleDateString()
                      : 'Recently'}
                  </span>

                  {status === 'pending' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={processingId === uid}
                        onClick={() => handleReview(reqUser, 'reject')}
                        className="px-3.5 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <X className="h-4 w-4" />
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={processingId === uid}
                        onClick={() => handleReview(reqUser, 'approve')}
                        className="px-4 py-2 rounded-lg bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" />
                        Approve as Teacher
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-medium text-gray-500">
                      Current Role: <strong className="capitalize text-gray-800">{reqUser.role}</strong>
                    </span>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
