import { createContext, useContext, useEffect, useState } from "react";
import { fetchColor } from "../api/color";

const ColorContext = createContext({ colors: [], status: "loading" });

export function ColorProvider({ children, providedColors }) {
  const [colors, setColors] = useState([]);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  function reload() {
    setStatus("loading");
    setAttempt((count) => count + 1);
  }

  useEffect(() => {
    if (providedColors) return;
    let active = true;
    fetchColor()
      .then((colorData) => {
        if (active) {
          setColors(colorData);
          setStatus("ready");
        }
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [providedColors, attempt]);

  return (
    <ColorContext.Provider
      value={{
        colors: providedColors ?? colors,
        status: providedColors ? "ready" : status,
        reload,
      }}
    >
      {children}
    </ColorContext.Provider>
  );
}

export const usePalette = () => useContext(ColorContext);
export const useColors = () => usePalette().colors;
