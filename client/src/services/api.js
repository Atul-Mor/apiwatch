import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: { "Content-Type": "application/json" },
  timeout: 15000,
});

function getErrorMessage(error) {
  return (
    error.response?.data?.message ||
    error.message ||
    "Something went wrong while communicating with the API."
  );
}

export async function getChecks() {
  try {
    const response = await api.get("/checks");
    return response.data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function getCheck(id) {
  try {
    const response = await api.get(`/checks/${id}`);
    return response.data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function createCheck(values) {
  try {
    const response = await api.post("/checks", values);
    return response.data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function updateCheck(id, values) {
  try {
    const response = await api.put(`/checks/${id}`, values);
    return response.data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function deleteCheck(id) {
  try {
    const response = await api.delete(`/checks/${id}`);
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function runCheck(id) {
  try {
    const response = await api.post(`/checks/${id}/run`);
    return response.data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function saveBaseline(id) {
  try {
    const response = await api.post(`/checks/${id}/baseline`);
    return response.data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}
