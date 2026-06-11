import api from "./api";

export type LoginResponse = {
  access: string;
  refresh: string;
  user: {
    id: number;
    username: string;
    email: string;
    first_name?: string;
    last_name?: string;
  };
};

export type CurrentUserResponse = LoginResponse["user"];

export async function loginUser(username: string, password: string) {
  const response = await api.post<LoginResponse>("/auth/login/", {
    username,
    password,
  });

  return response.data;
}

export async function getCurrentUser() {
  const response = await api.get<CurrentUserResponse>("/auth/me/");
  return response.data;
}

export async function refreshAccessToken(refresh: string) {
  const response = await api.post<{ access: string }>("/auth/refresh/", {
    refresh,
  });

  return response.data.access;
}
