/**
 * Lets an agent answer once, and gives back the recording as AgentFootprint would save it. A turn that failed is saved too.
 *
 * It knows nothing of questions, people or versions. Whoever uses it can spend money, because an agent calls its model.
 */
export { recorded, type Turn } from './recorded.js';
