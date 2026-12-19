import api from './api';

export type TeamRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface TeamMember {
  id: number;
  user_id: number;
  role: 'admin' | 'member' | 'viewer';
  joined_at?: string;
  username: string;
  full_name?: string | null;
}

export interface TeamOwner {
  id: number;
  username: string;
  full_name?: string | null;
}

export interface Team {
  id: number;
  name: string;
  description?: string | null;
  owner: TeamOwner;
  created_at?: string | null;
  members?: TeamMember[];
}

export interface Project {
  id: number;
  team_id: number;
  name: string;
  description?: string | null;
  created_by: number;
  created_at?: string;
}

export const listTeams = async (): Promise<Team[]> => {
  const res = await api.get<{ teams: Team[] }>('/api/teams');
  return res.data.teams;
};

export const getTeam = async (id: number): Promise<Team> => {
  const res = await api.get<Team>(`/api/teams/${id}`);
  return res.data;
};

export const createTeam = async (payload: {
  name: string;
  description?: string;
}): Promise<Team> => {
  const res = await api.post<Team>('/api/teams', payload);
  return res.data;
};

export const updateTeam = async (
  id: number,
  payload: { name?: string; description?: string }
): Promise<Team> => {
  const res = await api.patch<Team>(`/api/teams/${id}`, payload);
  return res.data;
};

export const deleteTeam = async (id: number) => {
  const res = await api.delete(`/api/teams/${id}`);
  return res.data as { status: string; id: number };
};

export const listMembers = async (
  teamId: number
): Promise<{ owner: TeamOwner; members: TeamMember[] }> => {
  const res = await api.get(`/api/teams/${teamId}/members`);
  return res.data;
};

export const addMember = async (teamId: number, username: string, role: string) => {
  const res = await api.post(`/api/teams/${teamId}/members`, { username, role });
  return res.data as { status: string; user_id: number; role: string };
};

export const updateMemberRole = async (teamId: number, memberId: number, role: string) => {
  const res = await api.patch(`/api/teams/${teamId}/members/${memberId}`, { role });
  return res.data as { status: string; role: string };
};

export const removeMember = async (teamId: number, memberId: number) => {
  const res = await api.delete(`/api/teams/${teamId}/members/${memberId}`);
  return res.data as { status: string };
};

export const listProjects = async (teamId: number): Promise<Project[]> => {
  const res = await api.get<{ projects: Project[] }>(`/api/teams/${teamId}/projects`);
  return res.data.projects;
};

export const createProject = async (
  teamId: number,
  payload: { name: string; description?: string }
): Promise<Project> => {
  const res = await api.post(`/api/teams/${teamId}/projects`, payload);
  return res.data;
};
