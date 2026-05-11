'use server';

/**
 * @fileOverview This file implements a Genkit flow to analyze census data and
 * provide a concise summary of demographic trends for strategic planning.
 *
 * - demographicTrendSummary - A function that triggers the demographic trend analysis.
 * - DemographicTrendSummaryInput - The input type for the demographicTrendSummary function.
 * - DemographicTrendSummaryOutput - The return type for the demographicTrendSummary function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

// 1. Define Input Schema for the Flow
const CensusRecordSchema = z.object({
  vigencia: z.string().describe('The year or period of the census.'),
  resguardo: z.string().describe('The indigenous reservation name.'),
  comunidad: z.string().describe('The indigenous community name.'),
  familia: z.string().describe('The family name or identifier.'),
  tipoId: z.string().describe('Type of identification (e.g., CC, RC, TC).'),
  documento: z.string().describe('Identification document number.'),
  nombres: z.string().describe('First names of the individual.'),
  apellidos: z.string().describe('Last names of the individual.'),
  fechaNacimiento: z.string().describe('Date of birth in YYYY-MM-DD format.'),
  edad: z.string().describe('Age of the individual.'),
  parentesco: z.string().describe('Relationship to the head of the family.'),
  sexo: z.string().describe('Gender of the individual.'),
  estadoCivil: z.string().describe('Marital status.'),
  profesion: z.string().optional().describe('Profession of the individual.'),
  escolaridad: z.string().describe('Educational attainment.'),
  integrantes: z.string().describe('Number of family members.'),
  direccion: z.string().optional().describe('Residential address.'),
  telefono: z.string().optional().describe('Phone number.'),
});

const DemographicTrendSummaryInputSchema = z.object({
  governorName: z.string().describe('The name of the Governor requesting the analysis.'),
  censusData: z.array(CensusRecordSchema).describe('An array of census records for demographic trend analysis.'),
});
export type DemographicTrendSummaryInput = z.infer<typeof DemographicTrendSummaryInputSchema>;

// 2. Define Output Schema
const DemographicTrendSummaryOutputSchema = z.object({
  summary: z.string().describe('A concise summary of key demographic trends from the census data.'),
});
export type DemographicTrendSummaryOutput = z.infer<typeof DemographicTrendSummaryOutputSchema>;

// 3. Define Prompt with pre-processed input (fixing Handlebars JSON helper error)
const demographicTrendSummaryPrompt = ai.definePrompt({
  name: 'demographicTrendSummaryPrompt',
  input: { 
    schema: z.object({
      governorName: z.string(),
      censusDataJson: z.string().describe('Pre-stringified census data to avoid Handlebars logic errors.'),
    })
  },
  output: { schema: DemographicTrendSummaryOutputSchema },
  prompt: `Usted es un experto analista demográfico de alto nivel trabajando directamente para el Resguardo Indígena Zenú Alto San Jorge.
Su tarea es realizar un análisis GLOBAL de toda la información censal recolectada para el Gobernador {{{governorName}}}.

El objetivo es proporcionar una visión estratégica que ayude en la toma de decisiones. El análisis debe ser formal, profundo y respetuoso, reconociendo la autonomía del resguardo.

Por favor, analice los datos centrándose en:
1. PANORAMA GENERAL: Resumen total de la población y su distribución en el resguardo.
2. DINÁMICA DE CRECIMIENTO: Identifique tendencias en nacimientos y nuevos ingresos familiares por vigencia.
3. ESTRUCTURA SOCIAL Y ETARIA: ¿Cómo está compuesta la población por edades? Identifique grupos vulnerables o en crecimiento (niños, jóvenes, ancianos).
4. NIVEL EDUCATIVO Y PROFESIONAL: Resuma el nivel de escolaridad general y las profesiones más comunes, sugiriendo áreas de fortalecimiento.
5. RECOMENDACIONES ESTRATÉGICAS: Basado en los datos, ¿cuáles deberían ser las prioridades del Gobernador {{{governorName}}} para el próximo periodo?

Sea específico y use los datos reales proporcionados. Diríjase al Gobernador con respeto.

Aquí está la base de datos consolidada:
{{{censusDataJson}}}
`,
});

// 4. Define Flow
const demographicTrendSummaryFlow = ai.defineFlow(
  {
    name: 'demographicTrendSummaryFlow',
    inputSchema: DemographicTrendSummaryInputSchema,
    outputSchema: DemographicTrendSummaryOutputSchema,
  },
  async (input) => {
    // Pre-process the census data to JSON string to avoid logic in Handlebars template
    const censusDataJson = JSON.stringify(input.censusData, null, 2);
    
    const { output } = await demographicTrendSummaryPrompt({
      governorName: input.governorName,
      censusDataJson,
    });
    
    return output!;
  }
);

// 5. Export Wrapper Function
export async function demographicTrendSummary(
  input: DemographicTrendSummaryInput
): Promise<DemographicTrendSummaryOutput> {
  return demographicTrendSummaryFlow(input);
}
