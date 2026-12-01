import { CompanionLearnedMemory, CompanionProfile, PlanCircumstance } from './companionProfile';
import {
  analyzeFollowUpState,
  CompanionDailyPlan,
  FollowUpAnalysis,
  generateDailyPlan,
  GeneratePlanInput,
} from './companionPlanner';

export type CompanionAiMode = 'local-deterministic' | 'remote-gemini-proxy';

export interface CompanionAiStatus {
  mode: CompanionAiMode;
  backendAvailable: boolean;
  apiEndpoint: string | null;
  statusLabelAr: string;
  detailAr: string;
}

export interface CompanionAiPlanningRequest extends GeneratePlanInput {
  profile: CompanionProfile;
  memory: CompanionLearnedMemory;
  circumstance: PlanCircumstance;
}

export interface CompanionAiPlanningResponse {
  plan: CompanionDailyPlan;
  followUp: FollowUpAnalysis;
  providerStatus: CompanionAiStatus;
}

export interface CompanionAiAdapter {
  getStatus(): CompanionAiStatus;
  buildInteractivePlan(request: CompanionAiPlanningRequest): CompanionAiPlanningResponse;
}

/**
 * Deterministic local engine provider.
 * Strictly avoids client-side LLM secrets or simulated chatbot calls.
 * Can swap cleanly into a server-side Gemini proxy in a backend deployment.
 */
export class LocalHeuristicCompanionAdapter implements CompanionAiAdapter {
  getStatus(): CompanionAiStatus {
    return {
      mode: 'local-deterministic',
      backendAvailable: false,
      apiEndpoint: null,
      statusLabelAr: 'محرك التخطيط المحلي الذكي نشط',
      detailAr:
        'يعتمد المساعد حالياً على محرك تخطيط محلي حتمي يحترم مواقيت الصلاة وروتينك دون إرسال بياناتك لخادم خارجي؛ ولا تُضاف مفاتيح ذكاء اصطناعي داخل المتصفح.',
    };
  }

  buildInteractivePlan(request: CompanionAiPlanningRequest): CompanionAiPlanningResponse {
    const plan = generateDailyPlan(request);
    const followUp = analyzeFollowUpState({
      dateKey: request.dateKey,
      currentTotalSeconds: request.currentTotalSeconds,
      nowMs: request.nowMs ?? Date.now(),
      tasks: request.tasks,
      prayers: request.prayers,
      completedPrayers: request.completedPrayers,
      completedRawatib: request.completedRawatib,
      plan,
      profile: request.profile,
      dismissedIds: request.dismissedIds ?? [],
    });

    return {
      plan,
      followUp,
      providerStatus: this.getStatus(),
    };
  }
}

export const defaultCompanionAiAdapter: CompanionAiAdapter = new LocalHeuristicCompanionAdapter();
