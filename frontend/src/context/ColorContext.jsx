import { createContext, useContext, useEffect, useState } from "react";
import { fetchColor } from "../api/color";
import { useModal } from "./ModalContext";

const ColorContext = createContext([]);

export function ColorProvider({ children, providedColors }) {
  const [colors, setColors] = useState([]);
  const { openModal } = useModal();

  useEffect(() => {
    if (providedColors) return;
    let active = true;
    fetchColor().then((colorData) => {
      if (active) setColors(colorData);
    }).catch((error) => {
      if (active) openModal(error.message);
    });
    return () => { active = false; };
  }, [providedColors]);

  return (
    <ColorContext.Provider value={providedColors ?? colors}>{children}</ColorContext.Provider>
  );
}

export const useColors = () => useContext(ColorContext);
