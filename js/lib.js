// Preact + htm (גרסה נעולה). אין שלב build: הדפדפן טוען מודולים ישירות.
// מעבר עתידי ל-React/Vite הוא מכני: אותם hooks ואותו מבנה רכיבים.
export {
  h, html, render, Component, createContext,
  useState, useReducer, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useContext,
} from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
