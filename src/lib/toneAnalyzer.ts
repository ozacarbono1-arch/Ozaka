import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function analyzeTextTone(text: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analiza el tono y tema del siguiente texto y devuelve un color hexadecimal (ej: #ccff00) que lo represente mejor. 
    - Si es alegre/positivo: amarillos/verdes brillantes.
    - Si es triste/melancólico: azules/violetas.
    - Si es tenso/acción: rojos/naranjas.
    - Si es técnico/robótico: cian/gris metálico.
    - Si es misterioso: purpuras oscuros.
    
    Devuelve SOLO el código hexadecimal.
    
    Texto: "${text.substring(0, 500)}..."`,
    });

    const color = response.text?.trim() || "#ccff00";
    
    // Validate hex color
    if (/^#[0-9A-F]{6}$/i.test(color)) {
      return color;
    }
    return "#ccff00"; // Default
  } catch (error) {
    console.error("Error analyzing tone:", error);
    return "#ccff00";
  }
}
