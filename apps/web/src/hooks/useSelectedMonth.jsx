import { createContext, useContext, useMemo, useState } from "react";

const MonthContext = createContext(null);

export function MonthProvider({ children }) {
  const [monthValue, setMonthValue] = useState(() => localStorage.getItem("duty-roster-month") ?? "2026-06");

  const value = useMemo(() => {
    const [year, month] = monthValue.split("-").map(Number);
    return {
      year,
      month,
      monthValue,
      setMonthValue: (nextValue) => {
        localStorage.setItem("duty-roster-month", nextValue);
        setMonthValue(nextValue);
      }
    };
  }, [monthValue]);

  return <MonthContext.Provider value={value}>{children}</MonthContext.Provider>;
}

export function useSelectedMonth() {
  const context = useContext(MonthContext);
  if (!context) throw new Error("useSelectedMonth must be used inside MonthProvider.");
  return context;
}
