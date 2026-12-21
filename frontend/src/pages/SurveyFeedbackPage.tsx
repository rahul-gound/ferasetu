import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Bot, Download, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { Button } from '../components/ui/button';
import { getPlanBadge } from '../config/beta';

interface SurveyQuestion {
  id: string;
  question: string;
}

interface SurveyAnswer {
  questionId: string;
  answer: string;
}

interface SurveySummary {
  pain_points: string[];
  feature_requests: string[];
  urgency: 'high' | 'medium' | 'low';
  willingness_to_pay: 'yes' | 'maybe' | 'no';
  suggested_improvements: string[];
}

interface AssistantMessage {
  role: 'assistant' | 'user';
  text: string;
}

interface SurveySubmission {
  id: string;
  feedback: string;
  contact?: string;
  created_at: string;
}

export default function SurveyFeedbackPage() {
  const [questions, setQuestions] = useState<SurveyQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [history, setHistory] = useState<SurveySubmission[]>([]);
  const [aiMessages, setAiMessages] = useState<AssistantMessage[]>([]);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [assistantSummary, setAssistantSummary] = useState<SurveySummary | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [questionRes, historyRes] = await Promise.all([
          api.get<{ questions: SurveyQuestion[] }>('/survey/questions'),
          api.get<{ submissions: SurveySubmission[] }>('/survey/submissions'),
        ]);
        setQuestions(questionRes.data.questions || []);
        setHistory(historyRes.data.submissions || []);
        try {
          const assistantRes = await api.post<{
            reply: string;
            done: boolean;
            nextQuestion?: SurveyQuestion;
          }>('/survey/assistant', { answers: [], latestMessage: '' });
          setAiMessages([{ role: 'assistant', text: assistantRes.data.reply }]);
          setActiveQuestionId(assistantRes.data.done ? null : assistantRes.data.nextQuestion?.id || null);
        } catch {
          const firstQuestion = (questionRes.data.questions || [])[0];
          if (firstQuestion) {
            setAiMessages([{ role: 'assistant', text: firstQuestion.question }]);
            setActiveQuestionId(firstQuestion.id);
          }
        }
      } catch {
        toast.error('Unable to load survey right now');
      }
    };
    load();
  }, []);

  const answerList = useMemo<SurveyAnswer[]>(
    () =>
      Object.entries(answers)
        .filter(([, value]) => value.trim())
        .map(([questionId, answer]) => ({ questionId, answer })),
    [answers]
  );

  const starterBadge = getPlanBadge('basic') || 'Free (Beta)';

  const sendAssistantMessage = async (event: FormEvent) => {
    event.preventDefault();
    const text = aiInput.trim();
    if (!text || !activeQuestionId || aiLoading) return;

    const nextAnswers = { ...answers, [activeQuestionId]: text };
    setAnswers(nextAnswers);
    setAiMessages((prev) => [...prev, { role: 'user', text }]);
    setAiInput('');
    setAiLoading(true);

    try {
      const res = await api.post<{
        reply: string;
        done: boolean;
        nextQuestion?: SurveyQuestion;
        summary?: SurveySummary;
      }>('/survey/assistant', {
        answers: Object.entries(nextAnswers).map(([questionId, answer]) => ({ questionId, answer })),
        latestMessage: text,
      });

      setAiMessages((prev) => [...prev, { role: 'assistant', text: res.data.reply }]);
      setActiveQuestionId(res.data.done ? null : res.data.nextQuestion?.id || null);
      if (res.data.summary) setAssistantSummary(res.data.summary);
    } catch {
      toast.error('Assistant unavailable. You can still submit the form.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (answerList.length < 5) {
      toast.error('Please answer at least 5 survey questions.');
      return;
    }
    if (feedback.trim().length < 5) {
      toast.error('Please share a short feedback note.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/survey/submissions', {
        answers: answerList,
        feedback: feedback.trim(),
        contact: contact.trim(),
        summary: assistantSummary,
      });
      toast.success('Feedback submitted');
      setFeedback('');
      setContact('');

      const updated = await api.get<{ submissions: SurveySubmission[] }>('/survey/submissions');
      setHistory(updated.data.submissions || []);
    } catch {
      toast.error('Failed to submit feedback');
    } finally {
      setSubmitting(false);
    }
  };

  const exportSubmissions = async () => {
    try {
      const res = await api.get<{ csv: string }>('/survey/submissions/export');
      const blob = new Blob([res.data.csv || ''], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'survey-feedback.csv';
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Could not export submissions');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="border-b border-[#E5EAF2] pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#091124]">
          Survey &amp; Feedback
        </h1>
        <p className="mt-1 text-sm text-[#526077]">
          Share what would make FeraSetu more useful for your shop while the Starter plan is{' '}
          <span className="font-semibold text-[#0052FF]">{starterBadge}</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 space-y-5 rounded-2xl border border-[#E5EAF2] bg-white p-6"
        >
          <h2 className="font-display text-lg font-semibold text-[#091124]">Structured survey</h2>

          {questions.map((question, index) => (
            <div key={question.id}>
              <label
                htmlFor={`survey-q-${question.id}`}
                className="mb-1.5 block text-sm font-medium text-[#091124]"
              >
                {index + 1}. {question.question}
              </label>
              <input
                id={`survey-q-${question.id}`}
                value={answers[question.id] || ''}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [question.id]: e.target.value }))}
                placeholder="Type your answer"
                className="h-11 w-full rounded-xl border border-[#D5DCE8] bg-white px-3.5 text-sm text-[#091124] placeholder:text-[#64748B] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
              />
            </div>
          ))}

          <div>
            <label htmlFor="survey-feedback" className="mb-1.5 block text-sm font-medium text-[#091124]">
              General feedback
            </label>
            <textarea
              id="survey-feedback"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={4}
              placeholder="What should we fix or improve first?"
              className="w-full resize-y rounded-xl border border-[#D5DCE8] bg-white px-3.5 py-2.5 text-sm text-[#091124] placeholder:text-[#64748B] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
            />
          </div>

          <div>
            <label htmlFor="survey-contact" className="mb-1.5 block text-sm font-medium text-[#091124]">
              Contact email or phone (optional)
            </label>
            <input
              id="survey-contact"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="you@example.com"
              className="h-11 w-full rounded-xl border border-[#D5DCE8] bg-white px-3.5 text-sm text-[#091124] placeholder:text-[#64748B] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
            />
          </div>

          <Button type="submit" disabled={submitting} size="lg">
            <span>{submitting ? 'Submitting' : 'Submit feedback'}</span>
          </Button>
        </form>

        <div className="lg:col-span-5 flex flex-col rounded-2xl border border-[#E5EAF2] bg-white p-6">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF5FF] text-[#0052FF]">
              <Bot size={16} strokeWidth={1.75} />
            </span>
            <h2 className="font-display text-lg font-semibold text-[#091124]">Guided Q&amp;A</h2>
          </div>

          <div
            role="log"
            aria-label="FeraSetu AI survey conversation"
            className="mb-4 flex-1 min-h-[260px] max-h-[420px] overflow-y-auto rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] p-3.5 space-y-2.5"
          >
            {aiMessages.map((message, i) => (
              <div
                key={`${message.role}-${i}`}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <span
                  className={`inline-block max-w-[85%] rounded-xl px-3 py-2 text-sm leading-relaxed ${
                    message.role === 'user'
                      ? 'bg-[#0052FF] text-white'
                      : 'border border-[#E5EAF2] bg-white text-[#334155]'
                  }`}
                >
                  {message.text}
                </span>
              </div>
            ))}
          </div>

          <form onSubmit={sendAssistantMessage} className="flex gap-2">
            <input
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              disabled={!activeQuestionId || aiLoading}
              placeholder={activeQuestionId ? 'Type your answer' : 'Completed'}
              className="h-11 flex-1 rounded-xl border border-[#D5DCE8] bg-white px-3 text-sm text-[#091124] placeholder:text-[#64748B] focus:border-[#0052FF] focus:outline-none disabled:bg-[#F7F9FC]"
            />
            <Button
              type="submit"
              aria-label="Send answer"
              disabled={!activeQuestionId || aiLoading}
              size="icon"
              className="h-11 w-11"
            >
              <Send size={15} strokeWidth={2} />
            </Button>
          </form>

          {assistantSummary && (
            <div className="mt-4 rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] p-3.5 text-xs text-[#334155] space-y-1">
              <p className="font-semibold text-[#091124]">Summary</p>
              <p>Pain points: {assistantSummary.pain_points.join(', ')}</p>
              <p>Requests: {assistantSummary.feature_requests.join(', ')}</p>
              <p>Urgency: {assistantSummary.urgency}</p>
              <p>Willingness to pay: {assistantSummary.willingness_to_pay}</p>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[#E5EAF2] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-[#091124]">Recent submissions</h2>
          <Button type="button" variant="outline" size="sm" onClick={exportSubmissions}>
            <Download size={14} strokeWidth={1.75} />
            <span>Export CSV</span>
          </Button>
        </div>

        {history.length === 0 ? (
          <p className="mt-4 text-sm text-[#526077]">No submissions yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-[#E5EAF2] border-t border-[#E5EAF2]">
            {history.map((item) => (
              <div key={item.id} className="py-3.5 space-y-1">
                <p className="text-xs text-[#526077] tabular-nums">
                  {new Date(item.created_at).toLocaleString('en-IN')}
                </p>
                <p className="text-sm text-[#091124]">{item.feedback}</p>
                {item.contact && <p className="text-xs text-[#526077]">Contact: {item.contact}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
