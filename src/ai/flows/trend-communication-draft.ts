'use server';
/**
 * @fileOverview A Genkit flow for generating draft text for official communications based on demographic trends.
 *
 * - trendCommunicationDraft - A function that handles the generation of communication drafts.
 * - TrendCommunicationDraftInput - The input type for the trendCommunicationDraft function.
 * - TrendCommunicationDraftOutput - The return type for the trendCommunicationDraft function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const TrendCommunicationDraftInputSchema = z.object({
  demographicTrend: z
    .string()
    .describe(
      'A description of the significant demographic trend identified, including key findings and potential implications.'
    ),
});
export type TrendCommunicationDraftInput = z.infer<
  typeof TrendCommunicationDraftInputSchema
>;

const TrendCommunicationDraftOutputSchema = z.object({
  draftText: z
    .string()
    .describe(
      'The generated draft text for an official communication (announcement or report) articulating the demographic trend findings.'
    ),
});
export type TrendCommunicationDraftOutput = z.infer<
  typeof TrendCommunicationDraftOutputSchema
>;

export async function trendCommunicationDraft(
  input: TrendCommunicationDraftInput
): Promise<TrendCommunicationDraftOutput> {
  return trendCommunicationDraftFlow(input);
}

const trendCommunicationDraftPrompt = ai.definePrompt({
  name: 'trendCommunicationDraftPrompt',
  input: {schema: TrendCommunicationDraftInputSchema},
  output: {schema: TrendCommunicationDraftOutputSchema},
  prompt: `You are an AI assistant acting as a communication specialist for the "Resguardo Indígena Zenú Alto San Jorge" community.
Your task is to draft official communication text based on a given demographic trend.

The communication should be clear, accurate, and suitable for dissemination to the community or external partners.
Focus on articulating the findings and their implications in a respectful and informative manner.

Demographic Trend: {{{demographicTrend}}}

Generate the draft text for an official announcement or report based on the demographic trend provided.`,
});

const trendCommunicationDraftFlow = ai.defineFlow(
  {
    name: 'trendCommunicationDraftFlow',
    inputSchema: TrendCommunicationDraftInputSchema,
    outputSchema: TrendCommunicationDraftOutputSchema,
  },
  async input => {
    const {output} = await trendCommunicationDraftPrompt(input);
    if (!output) {
      throw new Error('Failed to generate communication draft.');
    }
    return output;
  }
);
