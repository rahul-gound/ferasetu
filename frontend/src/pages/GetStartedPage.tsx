import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Globe,
  MessageSquare,
  Package,
  Rocket,
  Send,
  Sparkles,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Button } from '../components/ui/button';
import StorefrontPreviewCard from '../components/onboarding/StorefrontPreviewCard';

interface Question {
  id: string;
  questionKey: string;
  placeholderKey: string;
  key: keyof PersonalizationData;
}

interface PersonalizationData {
  business_name: string;
  business_type: string;
  business_description: string;
  target_audience: string;
  main_products: string;
  preferred_language: string;
  phone?: string;
}

const QUESTIONS: Question[] = [
  { id: '1', questionKey: 'businessName', placeholderKey: 'businessNamePlaceholder', key: 'business_name' },
  { id: '2', questionKey: 'businessType', placeholderKey: 'businessTypePlaceholder', key: 'business_type' },
  { id: '3', questionKey: 'description', placeholderKey: 'descriptionPlaceholder', key: 'business_description' },
  { id: '4', questionKey: 'targetAudience', placeholderKey: 'targetAudiencePlaceholder', key: 'target_audience' },
  { id: '5', questionKey: 'mainProducts', placeholderKey: 'mainProductsPlaceholder', key: 'main_products' },
  { id: '6', questionKey: 'preferredLanguage', placeholderKey: 'preferredLanguagePlaceholder', key: 'preferred_language' },
];

export default function GetStartedPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, updateUser } = useAuth();
  const { translate } = useLanguage();

  const setupSteps = [
    { icon: <Package size={16} strokeWidth={1.75} />, title: translate('addFirstProduct'), desc: 'Add a product with name, price, and photo' },
    { icon: <Sparkles size={16} strokeWidth={1.75} />, title: 'Design with FeraSetu AI', desc: 'Shape your storefront inside the live Canvas' },
    { icon: <Globe size={16} strokeWidth={1.75} />, title: translate('personalizeStore'), desc: 'Add your store link or custom domain' },
    { icon: <Rocket size={16} strokeWidth={1.75} />, title: translate('goLive'), desc: 'Publish and share directly with buyers' },
  ];

  const [currentStep, setCurrentStep] = useState(0);
  const [data, setData] = useState<PersonalizationData>({
    business_name: user?.business_name || '',
    business_type: '',
    business_description: '',
    target_audience: '',
    main_products: '',
    preferred_language: user?.preferred_language || 'en',
  });
  const [showAIAssistant, setShowAIAssistant] = useState(false);
  const [aiMessages, setAiMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiMessages]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setData((prev) => ({ ...prev, [name]: value }));
  };

  const handleNext = () => {
    const currentQuestion = QUESTIONS[currentStep];
    const fieldValue = data[currentQuestion.key];
    if (!fieldValue || !fieldValue.trim()) {
      toast.error(translate('Please answer this question'));
      return;
    }
    if (currentStep < QUESTIONS.length - 1) setCurrentStep((prev) => prev + 1);
  };

  const handleSkip = () => {
    if (currentStep < QUESTIONS.length - 1) setCurrentStep((prev) => prev + 1);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      await api.put('/users/me', {
        business_name: data.business_name,
        preferredLanguage: data.preferred_language,
      });
      return data;
    },
    onSuccess: () => {
      toast.success(translate('profileUpdated'));
      updateUser({
        business_name: data.business_name,
        preferred_language: data.preferred_language,
      });
      queryClient.invalidateQueries({ queryKey: ['user'] });
      setTimeout(() => navigate('/dashboard'), 600);
    },
    onError: () => {
      toast.error(translate('profileSaveFailed'));
    },
  });

  const sendAIMessage = async () => {
    if (!aiInput.trim() || aiLoading) return;
    const userMsg = aiInput;
    setAiInput('');
    setAiMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    setAiLoading(true);
    try {
      const res = await api.post('/ai/chat', {
        message: userMsg,
        language: data.preferred_language,
      });
      setAiMessages((prev) => [...prev, { role: 'assistant', content: res.data.content }]);
    } catch {
      toast.error('Could not get a response');
    } finally {
      setAiLoading(false);
    }
  };

  const currentQuestion = QUESTIONS[currentStep];
  const isLastStep = currentStep === QUESTIONS.length - 1;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] px-4 py-10">
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-3xl border border-[#E5EAF2] bg-white shadow-ambient-lg md:grid-cols-12">
        {/* Left: Form / AI Helper */}
        <div className="flex flex-col justify-between p-6 sm:p-10 md:col-span-7">
          <div>
            <div className="mb-8 flex items-center gap-3">
              <img src="/logo-official.png" alt="FeraSetu" className="h-8 w-auto object-contain" />
            </div>

            <div className="mb-8 space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#091124]">
                {translate('welcome')}
              </h1>
              <p className="text-sm text-[#526077]">
                Set up your shop profile in {QUESTIONS.length} short steps.
              </p>
            </div>

            {/* Step Progress */}
            <div className="mb-8 space-y-2">
              <div className="flex gap-1.5">
                {QUESTIONS.map((q, idx) => (
                  <div
                    key={q.id}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      idx <= currentStep ? 'bg-[#0052FF]' : 'bg-[#E5EAF2]'
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs font-medium text-[#526077] tabular-nums">
                Step {currentStep + 1} of {QUESTIONS.length}
              </p>
            </div>
          </div>

          {!showAIAssistant ? (
            <div className="space-y-6">
              <div>
                <label
                  htmlFor={`gs-${currentQuestion.key}`}
                  className="mb-2.5 block font-display text-xl font-semibold text-[#091124]"
                >
                  {translate(currentQuestion.questionKey as any)}
                </label>
                <input
                  id={`gs-${currentQuestion.key}`}
                  type="text"
                  name={currentQuestion.key}
                  value={data[currentQuestion.key] || ''}
                  onChange={handleInputChange}
                  placeholder={translate(currentQuestion.placeholderKey as any)}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      isLastStep ? saveMutation.mutate() : handleNext();
                    }
                  }}
                  className="h-12 w-full rounded-xl border border-[#D5DCE8] bg-white px-4 text-sm text-[#091124] placeholder:text-[#64748B] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  type="button"
                  size="lg"
                  disabled={saveMutation.isPending}
                  onClick={isLastStep ? () => saveMutation.mutate() : handleNext}
                  className="flex-1"
                >
                  <span>
                    {isLastStep
                      ? saveMutation.isPending
                        ? 'Saving'
                        : translate('finish')
                      : translate('next')}
                  </span>
                  {isLastStep ? <ArrowRight size={17} /> : <ChevronRight size={17} />}
                </Button>
                {!isLastStep && (
                  <Button type="button" variant="outline" size="lg" onClick={handleSkip}>
                    {translate('skip')}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={() => setShowAIAssistant(true)}
                  aria-label="Ask FeraSetu AI"
                  title="Ask FeraSetu AI"
                  className="h-12 w-12"
                >
                  <MessageSquare size={18} strokeWidth={1.75} />
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex h-[320px] flex-col gap-3">
              <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] p-3.5 space-y-2.5">
                {aiMessages.length === 0 && (
                  <p className="py-6 text-center text-sm text-[#526077]">
                    Ask anything about setting up your store.
                  </p>
                )}
                {aiMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <span
                      className={`max-w-[82%] rounded-xl px-3 py-2 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[#0052FF] text-white'
                          : 'border border-[#E5EAF2] bg-white text-[#334155]'
                      }`}
                    >
                      {msg.content}
                    </span>
                  </div>
                ))}
                {aiLoading && (
                  <p className="text-xs font-medium text-[#526077]">Thinking...</p>
                )}
                <div ref={chatEndRef} />
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendAIMessage()}
                  placeholder="Ask a question"
                  disabled={aiLoading}
                  className="h-11 flex-1 rounded-xl border border-[#D5DCE8] bg-white px-3.5 text-sm text-[#091124] focus:border-[#0052FF] focus:outline-none"
                />
                <Button type="button" size="icon" onClick={sendAIMessage} disabled={aiLoading || !aiInput.trim()}>
                  <Send size={15} />
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowAIAssistant(false)}>
                  Back
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Deep Navy Preview Panel */}
        <div className="hidden flex-col justify-between bg-[#091124] p-10 text-white md:col-span-5 md:flex">
          <div className="space-y-6">
            <StorefrontPreviewCard
              businessName={data.business_name}
              businessType={data.business_type}
              mainProducts={data.main_products}
            />

            <div className="space-y-3">
              <h2 className="font-display text-sm font-semibold text-[#CBD5E1]">Next steps</h2>
              <div className="divide-y divide-[#182848] border-y border-[#182848]">
                {setupSteps.map((step) => (
                  <div key={step.title} className="flex gap-3 py-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#101C36] text-[#60A5FA]">
                      {step.icon}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">{step.title}</p>
                      <p className="text-xs text-[#94A3B8]">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <ul className="mt-8 space-y-2 text-xs text-[#CBD5E1]">
            <li className="flex items-center gap-2">
              <Check size={14} className="text-[#EA580C]" strokeWidth={2.5} />
              <span>0% FeraSetu platform commission</span>
            </li>
            <li className="flex items-center gap-2">
              <Check size={14} className="text-[#60A5FA]" strokeWidth={2.5} />
              <span>Export your catalog and orders anytime</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
