
"use client";

/**
 * @fileOverview Registro Oficial de NITs y Nombres de Alcaldías y Gobernaciones.
 * Permite la automatización del registro de veedurías institucionales.
 */

export interface EntityInfo {
  name: string;
  nit: string;
  ethnicLiaison?: string;
}

export const ALCALDIA_NIT_REGISTRY: Record<string, EntityInfo> = {
  "Montelíbano": { name: "ALCALDÍA DE MONTELÍBANO", nit: "891.080.013-1" },
  "Puerto Libertador": { name: "ALCALDÍA DE PUERTO LIBERTADOR", nit: "800.096.790-2" },
  "San José de Uré": { name: "ALCALDÍA DE SAN JOSÉ DE URÉ", nit: "900.203.468-2" },
  "Ayapel": { name: "ALCALDÍA DE AYAPEL", nit: "891.080.009-1" },
  "Planeta Rica": { name: "ALCALDÍA DE PLANETA RICA", nit: "891.080.024-8" },
  "Buenavista": { name: "ALCALDÍA DE BUENAVISTA", nit: "800.096.786-0" },
  "La Apartada": { name: "ALCALDÍA DE LA APARTADA", nit: "812.000.518-8" },
  "Tierralta": { name: "ALCALDÍA DE TIERRALTA", nit: "891.080.026-0" },
  "Montería": { name: "ALCALDÍA DE MONTERÍA", nit: "800.096.734-7" },
  "Lorica": { name: "ALCALDÍA DE LORICA", nit: "891.080.012-4" },
  "Tuchín": { name: "ALCALDÍA DE TUCHÍN", nit: "900.201.234-5" },
  "San Andrés de Sotavento": { name: "ALCALDÍA DE SAN ANDRÉS DE SOTAVENTO", nit: "891.080.022-2" },
  "Sahagún": { name: "ALCALDÍA DE SAHAGÚN", nit: "891.080.021-9" },
  "Cereté": { name: "ALCALDÍA DE CERETÉ", nit: "891.080.010-0" },
};

export const GOBERNACION_NIT_REGISTRY: Record<string, EntityInfo> = {
  "CÓRDOBA": { 
    name: "GOBERNACIÓN DE CÓRDOBA", 
    nit: "800.096.734-7", 
    ethnicLiaison: "SECRETARÍA DE ASUNTOS ÉTNICOS DE CÓRDOBA" 
  },
  "ANTIOQUIA": { 
    name: "GOBERNACIÓN DE ANTIOQUIA", 
    nit: "890.900.286-0", 
    ethnicLiaison: "GERENCIA DE ETNIAS DE ANTIOQUIA" 
  },
  "SUCRE": { 
    name: "GOBERNACIÓN DE SUCRE", 
    nit: "892.200.019-1", 
    ethnicLiaison: "SECRETARÍA DE GOBIERNO - ENLACE ÉTNICO" 
  },
};

export const getAlcaldiaData = (municipio: string): EntityInfo => {
  return ALCALDIA_NIT_REGISTRY[municipio] || { 
    name: `ALCALDÍA DE ${municipio.toUpperCase()}`, 
    nit: "" 
  };
};

export const getGobernacionData = (departamento: string): EntityInfo => {
  return GOBERNACION_NIT_REGISTRY[departamento.toUpperCase()] || { 
    name: `GOBERNACIÓN DE ${departamento.toUpperCase()}`, 
    nit: "",
    ethnicLiaison: "ENLACE ÉTNICO DEPARTAMENTAL"
  };
};
