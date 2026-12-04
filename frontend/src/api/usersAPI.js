import axiosInstance from './axiosInstance';

export const usersAPI = {
  getUsers: async (params = {}) => {
    const response = await axiosInstance.get('/users', { params });
    return response.data.data;
  },

  getUserById: async (id) => {
    const response = await axiosInstance.get(`/users/${id}`);
    return response.data.data;
  },

  updateUser: async (id, userData) => {
    const response = await axiosInstance.put(`/users/${id}`, userData);
    return response.data.data;
  },

  deleteUser: async (id) => {
    const response = await axiosInstance.delete(`/users/${id}`);
    return response.data;
  },

  getPreferences: async (id) => {
    const response = await axiosInstance.get(`/users/${id}/preferences`);
    return response.data.data;
  },

  updatePreferences: async (id, preferences) => {
    const response = await axiosInstance.put(`/users/${id}/preferences`, preferences);
    return response.data.data;
  },

  requestTeacherRole: async (reason = '') => {
    const response = await axiosInstance.post('/users/teacher-request', { reason });
    return response.data.data;
  },

  getTeacherRequests: async (status) => {
    const response = await axiosInstance.get('/users/teacher-requests', {
      params: status ? { status } : undefined,
    });
    return response.data.data;
  },

  reviewTeacherRequest: async (userId, action) => {
    const response = await axiosInstance.patch(`/users/${userId}/teacher-request`, { action });
    return response.data.data;
  },
};

export default usersAPI;
