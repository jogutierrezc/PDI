import { createContext, useContext } from "react";

/**
 * El campus del informe que se está diligenciando (slug de `campuses`), o vacío si la unidad es de toda la UDES.
 * La Vicerrectoría Académica de Cúcuta y la de Valledupar son unidades distintas (0297): sus cifras vivas se piden
 * de su campus y quien diligencia no puede cambiarlo, para que los dos informes no se mezclen.
 */
export const SedeFijaContext = createContext<string>("");
export const useSedeFija = () => useContext(SedeFijaContext);
