
import { GoogleGenAI } from "@google/genai";
import { SoilParameters, GridPoint } from "../types";

export const getSimulationAnalysis = async (
  params: SoilParameters,
  results: GridPoint[],
  time: number
) => {
  const prompt = `
    作为一位资深的土壤物理学家和农田水利工程师，请根据以下精细化的土壤物理参数和模拟数据，撰写一份科学分析报告。

    **1. 土壤物理特性参数：**
    - 土壤质地: ${params.soilType}
    - 物理组成: 砂粒 ${params.sand}%, 粉粒 ${params.silt}%, 黏粒 ${params.clay}%
    - 容重: ${params.bulkDensity} g/cm³
    - 饱和导水率 (Ks): ${params.Ks} cm/min
    - VG模型参数: α=${params.alpha}, n=${params.n}
    - 初始含水率: ${params.initialTheta} cm³/cm³

    **2. 模拟阶段性结果 (T = ${time} 分钟)：**
    ${JSON.stringify(results.map(r => `(X=${r.x}cm, Z=${r.z}cm) => θ=${r.theta.toFixed(4)}`))}

    **3. 报告撰写要求：**
    (1) **入渗动力学分析**：结合砂/粉/黏粒比例，分析水分在该质地土壤中的运动特征（扩散速度、湿润锋形态）。
    (2) **持水能力评估**：分析该土壤的毛管力和持水特性对农业灌溉间隔的影响。
    (3) **灌溉方案优化建议**：基于模拟的二维湿润范围，建议合理的灌溉强度、滴头间距及灌溉时长，以避免深层渗漏或地表径流。
    (4) **土壤改良意见**：针对该特定物理组成的土壤，提出调节容重或改善孔隙结构的措施。
  `;

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return "AI 分析服务暂时不可用，请检查物理模型参数是否在合理范围内。";
  }
};
