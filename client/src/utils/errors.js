// turns an error into a friendly message for the user
export const getErrorMessage = (err) =>
  err?.response?.data?.message ||
  (err?.request ? 'Cannot reach the server. Please try again.' : err?.message || 'Something went wrong');