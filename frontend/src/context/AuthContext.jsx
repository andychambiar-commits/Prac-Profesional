import { createContext, useContext, useState, useEffect } from "react";
import api from "../api/client";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const restaurarSesion = async () => {
      const token = localStorage.getItem("forge3d_token");
      if (!token) {
        setCargando(false);
        return;
      }
      try {
        const { data } = await api.get("/usuarios/perfil");
        setUsuario(data);
      } catch {
        localStorage.removeItem("forge3d_token");
        setUsuario(null);
      } finally {
        setCargando(false);
      }
    };
    restaurarSesion();
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem("forge3d_token", data.token);
    setUsuario(data.usuario);
    return data.usuario;
  };

  const register = async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    localStorage.setItem("forge3d_token", data.token);
    setUsuario(data.usuario);
    return data.usuario;
  };

  const logout = () => {
    localStorage.removeItem("forge3d_token");
    setUsuario(null);
  };

  const esAdmin = usuario?.rol === "ADMIN_DISENADOR";

  return (
    <AuthContext.Provider
      value={{ usuario, cargando, esAdmin, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);