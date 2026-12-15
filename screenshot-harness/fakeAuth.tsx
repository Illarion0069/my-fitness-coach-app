import { createContext, useContext, type ReactNode } from 'react';
import { tables, USER_ID } from './fixtures';

const p = tables.profiles[0];
const value = {
  user: { id: USER_ID, email: p.email } as any, session: { access_token: 'harness' } as any,
  profile: { id: p.id, user_id: USER_ID, full_name: p.full_name, email: p.email, phone: p.phone, gender: p.gender, telegram_link_code: null, telegram_chat_id: null },
  isTrainer: false, loading: false, signOut: async () => {}, refreshProfile: async () => {}, checkAccount: async () => true,
};
const Ctx = createContext(value);
export const AuthProvider = ({ children }: { children: ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>;
export const useAuth = () => useContext(Ctx);
