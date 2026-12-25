'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';

interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string, userData: User) => void;
  logout: () => void;
  loading: boolean;
}

// מספק מצב ברירת מחדל להקשר האימות לפני חיבורו לספק.
const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  login: () => {},
  logout: () => {},
  loading: true,
});

// מנהל את מצב ההתחברות, אחסונו והגנת הנתיבים באפליקציה.
export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  // משחזר את המשתמש והאסימון מהאחסון המקומי בעת טעינת האפליקציה.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      try {
        const storedUser = localStorage.getItem('user');
        setUser(storedUser ? JSON.parse(storedUser) : null);
        setToken(localStorage.getItem('token'));
      } catch (error) {
        console.error('Failed to restore auth session:', error);
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        setUser(null);
        setToken(null);
      } finally {
        setLoading(false);
      }
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  // מזהה את מסכי הכניסה וההרשמה שאינם דורשים התחברות.
  const isPublicRoute = pathname === '/login' || pathname === '/register';

  // מעביר משתמש לא מחובר מדפים פרטיים אל מסך ההתחברות.
  useEffect(() => {
    if (!loading && !token && !isPublicRoute) {
      router.replace('/login');
    }
  }, [isPublicRoute, loading, router, token]);

  // שומר פרטי התחברות ומעביר את המשתמש ללוח הבקרה.
  const login = (newToken: string, userData: User) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(userData));
    setToken(newToken);
    setUser(userData);
    router.push('/dashboard');
  };

  // מסיר את פרטי ההתחברות השמורים ומעביר למסך הכניסה.
  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    router.push('/login');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, loading }}>
      {isPublicRoute || (!loading && token) ? children : null}
    </AuthContext.Provider>
  );
};

// מחזיר את הקשר האימות עבור קומפוננטות הצרכן.
export const useAuth = () => useContext(AuthContext);