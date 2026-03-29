import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, User, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { toast } from 'react-hot-toast';
import { auth, db } from '../firebase';
import { UserProfile } from '../types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  accessToken: string | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  requestSheetsAccess: () => Promise<string | null>;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  useEffect(() => {
    const token = sessionStorage.getItem('googleAccessToken');
    if (token) setAccessToken(token);

    let unsubscribe = () => {};
    let unsubProfile = () => {};
    
    // Fallback timeout to prevent infinite loading if Firebase auth hangs
    const timeoutId = setTimeout(() => {
      setLoading(false);
    }, 5000);

    try {
      unsubscribe = onAuthStateChanged(auth, async (user) => {
        clearTimeout(timeoutId);
        setUser(user);
        if (user) {
          try {
            const profileRef = doc(db, 'users', user.uid);
            const profileSnap = await getDoc(profileRef);
            
            if (!profileSnap.exists()) {
              const newProfile: UserProfile = {
                uid: user.uid,
                email: user.email || '',
                displayName: user.displayName || '',
                language: 'tr',
                currency: '₺',
                unit: 'L/100km'
              };
              await setDoc(profileRef, newProfile);
              setProfile(newProfile);
            } else {
              setProfile(profileSnap.data() as UserProfile);
            }

            // Listen for profile changes
            unsubProfile(); // Unsubscribe from previous if any
            unsubProfile = onSnapshot(profileRef, (doc) => {
              if (doc.exists()) {
                setProfile(doc.data() as UserProfile);
              }
            });
            setLoading(false);
          } catch (error) {
            console.error("Error fetching profile:", error);
            setLoading(false);
          }
        } else {
          unsubProfile(); // Unsubscribe when logged out
          setProfile(null);
          setLoading(false);
        }
      });
    } catch (error) {
      console.error("Auth initialization error:", error);
      clearTimeout(timeoutId);
      setLoading(false);
    }

    return () => {
      clearTimeout(timeoutId);
      unsubscribe();
      unsubProfile();
    };
  }, []);

  const login = async () => {
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/spreadsheets.readonly');
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setAccessToken(credential.accessToken);
        sessionStorage.setItem('googleAccessToken', credential.accessToken);
      }
    } catch (error: any) {
      console.error("Login Error:", error);
      if (error.code === 'auth/unauthorized-domain') {
        toast.error(
          <div className="flex flex-col gap-2">
            <p className="font-bold">Yetkisiz Alan Adı (Unauthorized Domain)</p>
            <p className="text-sm">Lütfen Firebase Console'a gidin:</p>
            <ol className="text-sm list-decimal list-inside">
              <li>Authentication -&gt; Settings -&gt; Authorized domains</li>
              <li>'Add domain' butonuna tıklayın</li>
              <li>Şu alan adını ekleyin: <b>{window.location.hostname}</b></li>
            </ol>
          </div>,
          { duration: 10000 }
        );
      } else {
        toast.error(`Giriş başarısız oldu (Login failed): ${error.message}`);
      }
    }
  };

  const requestSheetsAccess = async (): Promise<string | null> => {
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/spreadsheets.readonly');
      provider.setCustomParameters({
        prompt: 'consent'
      });
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setAccessToken(credential.accessToken);
        sessionStorage.setItem('googleAccessToken', credential.accessToken);
        return credential.accessToken;
      }
      return null;
    } catch (error: any) {
      console.error("Sheets Access Error:", error);
      if (error.code === 'auth/unauthorized-domain') {
        toast.error(
          <div className="flex flex-col gap-2">
            <p className="font-bold">Yetkisiz Alan Adı (Unauthorized Domain)</p>
            <p className="text-sm">Lütfen Firebase Console'a gidin:</p>
            <ol className="text-sm list-decimal list-inside">
              <li>Authentication -&gt; Settings -&gt; Authorized domains</li>
              <li>'Add domain' butonuna tıklayın</li>
              <li>Şu alan adını ekleyin: <b>{window.location.hostname}</b></li>
            </ol>
          </div>,
          { duration: 10000 }
        );
      } else {
        toast.error(`Google Sheets izni alınamadı: ${error.message}`);
      }
      return null;
    }
  };

  const logout = async () => {
    setAccessToken(null);
    sessionStorage.removeItem('googleAccessToken');
    await signOut(auth);
  };

  const updateProfile = async (data: Partial<UserProfile>) => {
    if (user) {
      const profileRef = doc(db, 'users', user.uid);
      await setDoc(profileRef, data, { merge: true });
    }
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, accessToken, login, logout, requestSheetsAccess, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
