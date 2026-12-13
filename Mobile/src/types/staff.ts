export type StaffRole = 'administrator' | 'operator';

export type StaffSession = {
  token: string;
  role: StaffRole;
  email: string;
  name: string;
};

export type StaffAccount = {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  active: boolean;
};
