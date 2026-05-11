
"use client";

/**
 * @fileOverview Utilidades lógicas y datos base para el sistema de censo Zenú.
 * Normalizado a MAYÚSCULAS para consistencia en bases de datos y desplegables.
 * Implementa el cálculo dinámico de edad en tiempo real.
 */

export const DEFAULT_FIELDS = [
  "VIGENCIA", 
  "RESGUARDO INDIGENA", 
  "COMUNIDAD INDIGENA", 
  "FAMILIA", 
  "TIPO IDENTIFICACION", 
  "NUMERO DOCUMENTO", 
  "NOMBRES", 
  "APELLIDOS", 
  "FECHA NACIMIENTO", 
  "EDAD", 
  "PARENTESCO", 
  "SEXO", 
  "ESTADO CIVIL", 
  "PROFESION", 
  "ESCOLARIDAD", 
  "EPS",
  "ZONA DE RIESGO",
  "VICTIMA CONFLICTO",
  "FUENTE ABASTECIMIENTO AGUA",
  "SISTEMA DISPOSICION EXCRETAS",
  "DISPOSICION RESIDUOS SOLIDOS",
  "TIPO VIVIENDA",
  "MATERIAL PAREDES",
  "MATERIAL PISO",
  "MATERIAL TECHO",
  "ENERGIA ELECTRICA",
  "COMBUSTIBLE COCINA",
  "INTEGRANTES", 
  "DIRECCION", 
  "TELEFONO", 
  "USUARIO"
];

export const PARENTESCO_OPTIONS = [
  'JEFE DE FAMILIA', 'MADRE', 'PADRE', 'CÓNYUGE', 'HIJO', 'HIJA', 
  'NIETO', 'NIETA', 'SOBRINO', 'SOBRINA', 'ABUELO', 'ABUELA', 
  'HERMANO', 'HERMANA', 'PRIMO', 'PRIMA', 'TÍO', 'TÍA', 'OTRO'
];

export const SEXO_OPTIONS = ['MASCULINO', 'FEMENINO', 'OTRO'];

export const ESTADO_CIVIL_OPTIONS = [
  'SOLTERO/A', 'CASADO/A', 'UNIÓN LIBRE', 'VIUDO/A', 'DIVORCIADO/A'
];

export const ESCOLARIDAD_OPTIONS = [
  'NINGUNO', 'CDI', 'PREESCOLAR', 'BÁSICA PRIMARIA', 'BÁSICA SECUNDARIA', 
  'BACHILLER ACADÉMICO', 'BACHILLER TÉCNICO', 'TÉCNICO', 'TECNÓLOGO', 
  'UNIVERSITARIO', 'ESPECIALIZACIÓN', 'MAESTRÍA', 'DOCTORADO'
];

export const EPS_OPTIONS = [
  'MUTUAL SER',
  'NUEVA EPS',
  'COOSALUD',
  'SALUD TOTAL',
  'EPS SANITAS',
  'EPS SURA',
  'SAVIA SALUD',
  'ASMET SALUD',
  'AIC (ASOCIACIÓN INDÍGENA DEL CAUCA)',
  'ANAS WAYUU',
  'MALLAMAS',
  'PIJAOS SALUD',
  'COMPENSAR',
  'FAMISANAR',
  'CAFAM',
  'CAPRESOCA',
  'CAPITAL SALUD',
  'CONVIDA',
  'EMSSANAR',
  'DUSAKAWI',
  'CAJACOPI',
  'ECOOPSOS',
  'COMFACHOCÓ',
  'COMFAORIENTE',
  'COMFAGUAJIRA',
  'COMFANARIÑO',
  'NO AFILIADO',
  'OTRA / NO REGISTRADA'
];

export const RIESGO_OPTIONS = ['SI', 'NO'];
export const VICTIMA_OPTIONS = ['SI', 'NO'];

// OPCIONES DE SANEAMIENTO BÁSICO
export const AGUA_OPTIONS = [
  'ACUEDUCTO VEREDAL', 'POZO CON BOMBA', 'POZO SIN BOMBA', 'RIO O QUEBRADA', 'AGUA LLUVIA', 'REPRESA O ESTANQUES'
];

export const EXCRETAS_OPTIONS = [
  'SANITARIO CONECTADO AL ALCANTARILLADO', 'SANITARIO CONECTADO A POZO SÉPTICO', 'SANITARIO SIN CONEXIÓN', 'CAMPO ABIERTO'
];

export const BASURAS_OPTIONS = [
  'RECOLECCIÓN POR PARTE DEL SERVICIO DE ASEO', 'ENTERRAMIENTOS', 'QUEMA A CAMPO ABIERTO', 'VERTEDERO COMUNITARIO'
];

// OPCIONES DE ENTORNO DE VIVIENDA
export const TIPO_VIVIENDA_OPTIONS = [
  'CASA', 'REFUGIO NATURAL', 'CUEVAS', 'CARPAS', 'OTRO'
];

export const MATERIAL_PAREDES_OPTIONS = [
  'TABLA', 'BLOQUE', 'LADRILLO', 'BAHAREQUE', 'GUADUA', 'PLÁSTICO', 'TAMBO', 'OTRO'
];

export const MATERIAL_PISO_OPTIONS = [
  'CEMENTO', 'TIERRA O ARENA', 'BALDOSA', 'MADERA'
];

export const MATERIAL_TECHO_OPTIONS = [
  'ZINC', 'PALMA O PAJA', 'PLÁSTICO', 'OTRO'
];

export const ENERGIA_ELECTRICA_OPTIONS = ['SI', 'NO'];

export const COMBUSTIBLE_COCINA_OPTIONS = [
  'GAS NATURAL', 'GAS LICUADO DEL PETRÓLEO (PROPANO)', 'LEÑA O MADERA', 'PETRÓLEO / GASOLINA / ACPM', 'CARBÓN MINERAL', 'ENERGÍA ELÉCTRICA', 'OTRO'
];

export const WELCOME_MESSAGES = [
  "¡Bienvenido a la gestión del territorio! Que la sabiduría de nuestros ancestros guíe cada decisión.",
  "¡Bienvenido! Juntos fortalecemos la autonomía y la identidad del Pueblo Zenú.",
  "Es un honor contar con su liderazgo en este proceso de protección de nuestra gente.",
  "Bienvenido al sistema oficial. Su labor es fundamental para el futuro del Resguardo.",
  "¡Éxito en su gestión! Caminamos hacia un territorio más organizado y autónomo.",
  "La tierra es vida, y su gestión es el corazón de nuestra pervivencia. ¡Bienvenido!",
  "Gobernar es servir. Bienvenido al equipo que protege el Alto San Jorge.",
  "Sincronizando el futuro de nuestras parcialidades con identidad y respeto."
];

/**
 * Calcula la edad exacta a partir de la Fecha de Nacimiento.
 */
export const calculateAge = (birthDate: any): number => {
  if (!birthDate) return 0;
  let dateObj: Date;
  if (typeof birthDate === 'number') {
    dateObj = new Date((birthDate - 25569) * 86400 * 1000);
  } else if (typeof birthDate === 'string') {
    const cleaned = birthDate.trim();
    dateObj = new Date(cleaned);
    if (isNaN(dateObj.getTime())) {
      const parts = cleaned.split(/[-/]/);
      if (parts.length === 3) {
        if (parts[0].length === 4) dateObj = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        else dateObj = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
      }
    }
  } else {
    dateObj = new Date(birthDate);
  }
  if (isNaN(dateObj.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - dateObj.getFullYear();
  const m = today.getMonth() - dateObj.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dateObj.getDate())) age--;
  return age >= 0 ? age : 0;
};

export const calculateVigencia = (): string => {
  return new Date().getFullYear().toString();
};

export const getIdentificationType = (age: number): 'RC' | 'TI' | 'CC' => {
  if (age < 7) return 'RC';
  if (age < 18) return 'TI';
  return 'CC';
};

export const isValidUrl = (url: string | undefined | null): boolean => {
  if (!url) return false;
  return url.startsWith('http') || url.startsWith('data:image/') || url.startsWith('/');
};

export const isUserActive = (name: string, role: string, community?: string): boolean => {
  return true;
};

export const THEME_PRESETS = [
  { name: 'Zenú Tradicional', primary: '120 61% 34%', accent: '45 100% 50%', desc: 'Colores de la selva y el sol.' },
  { name: 'Caña Flecha', primary: '35 35% 45%', accent: '45 60% 85%', desc: 'Tonos naturales de la fibra ancestral.' },
  { name: 'Oro de los Finzenú', primary: '45 90% 35%', accent: '50 100% 60%', desc: 'El brillo de la orfebrería sagrada.' },
  { name: 'Selva Profunda', primary: '145 60% 20%', accent: '150 50% 50%', desc: 'Verdes intensos del Alto San Jorge.' },
  { name: 'Atardecer Zenú', primary: '15 80% 40%', accent: '35 90% 65%', desc: 'Calidez del sol sobre el territorio.' },
  { name: 'Tierra y Arcilla', primary: '25 60% 30%', accent: '35 80% 60%', desc: 'Inspirado en el suelo ancestral.' },
  { name: 'Agua San Jorge', primary: '200 70% 30%', accent: '190 60% 70%', desc: 'Tonos del río y la ciénaga.' },
  { name: 'Barro de Tuchín', primary: '20 40% 35%', accent: '30 50% 75%', desc: 'Inspirado en la alfarería tradicional.' },
  { name: 'Cielo del Resguardo', primary: '210 60% 40%', accent: '190 80% 85%', desc: 'Claridad del firmamento territorial.' },
  { name: 'Sombrero Vueltiao', primary: '0 0% 15%', accent: '0 0% 85%', desc: 'Elegancia en blanco y negro.' },
  { name: 'Semillas de Maíz', primary: '45 90% 45%', accent: '40 80% 65%', desc: 'La abundancia de nuestra cosecha.' },
  { name: 'Tejido de Vida', primary: '275 60% 35%', accent: '300 50% 75%', desc: 'Espiritualidad y unión comunitaria.' },
  { name: 'Barro Cocido', primary: '15 60% 40%', accent: '25 70% 70%', desc: 'Fuerza de la cerámica ancestral.' },
  { name: 'Flora del San Jorge', primary: '340 70% 40%', accent: '350 60% 85%', desc: 'Belleza de la naturaleza indómita.' },
  { name: 'Cacao y Territorio', primary: '25 40% 25%', accent: '35 60% 60%', desc: 'Tonos de la tierra productiva.' },
  { name: 'Soberanía Turquesa', primary: '175 80% 30%', accent: '180 60% 80%', desc: 'Espejos de agua del resguardo.' },
  { name: 'Amanecer Indígena', primary: '10 90% 55%', accent: '45 100% 85%', desc: 'Energía del primer rayo de sol.' },
  { name: 'Ancestros de Piedra', primary: '210 15% 35%', accent: '200 10% 80%', desc: 'Solidez de nuestra historia milenaria.' },
  { name: 'Corazón de Palma', primary: '90 40% 35%', accent: '100 50% 80%', desc: 'Fibras que tejen nuestro futuro.' },
  { name: 'Nocturno Zenú', primary: '240 40% 15%', accent: '260 50% 60%', desc: 'Profundidad de la noche en el resguardo.' }
];
