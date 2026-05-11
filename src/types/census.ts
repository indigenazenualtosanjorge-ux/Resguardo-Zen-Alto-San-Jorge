
export type CensusRecord = {
  id: string;
  vigencia: string;
  resguardo: string;
  comunidad: string;
  familia: string;
  tipoId: 'CC' | 'RC' | 'TI' | '';
  documento: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  edad: string;
  parentesco: 'Jefe de familia' | 'Madre' | 'Padre' | 'Cónyuge' | 'Hijo' | 'Hija' | 'Sobrino' | 'Sobrina' | 'Abuelo' | 'Abuela' | 'Nieta' | 'Nieto' | 'Otro' | '';
  sexo: 'Masculino' | 'Femenino' | 'Trans' | 'Otro' | '';
  estadoCivil: 'Soltero/a' | 'Casado/a' | 'Unión libre' | 'Viudo/a' | '';
  profesion?: string;
  escolaridad: 'CDI' | 'Jardín' | 'Preescolar' | 'Primaria' | 'Secundaria' | 'Bachiller' | 'Universitario' | 'Técnico' | 'Tecnólogo' | 'Profesional' | 'Postgrado' | 'Ninguno' | '';
  integrantes: string;
  direccion?: string;
  telefono?: string;
  registradoPor?: string;
  createdAt?: number;
  updatedAt?: number;
  isArchived?: boolean;
};

export type AttendanceSession = {
  id: string;
  subject: string;
  date: string;
  timestamp: number;
  presentIds: string[];
  totalJefesAtTime: number;
  isArchived?: boolean;
};

export type MeetingFile = {
  name: string;
  data: string;
  type: string;
};

export type MeetingActa = {
  id: string;
  date: string;
  subject: string;
  comunidad: string;
  description: string;
  fileName?: string; // Mantener por compatibilidad
  fileData?: string; // Mantener por compatibilidad
  fileType?: string; // Mantener por compatibilidad
  files?: MeetingFile[]; // Nuevo soporte múltiple
  timestamp: number;
  isArchived?: boolean;
};

export type UserRole = 'gobernador' | 'secretario' | 'alcaldia' | null;

export type AuthState = {
  user: string | null;
  role: UserRole;
  isAuthenticated: boolean;
};
