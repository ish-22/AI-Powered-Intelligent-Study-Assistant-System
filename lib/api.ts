const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'https://ai-powered-intelligent-study-assist-seven.vercel.app/api').replace(/\/+$/, '');

async function request<T>(
    path: string,
    options: RequestInit = {},
    token?: string
): Promise<T> {
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    // Add a 30s timeout signal if no signal provided
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    const signal = options.signal || controller.signal;

    try {
        const res = await fetch(`${API_URL}${path}`, {
            ...options,
            headers: {
                ...headers,
                ...(options.headers as Record<string, string> || {}),
            },
            credentials: 'include',
            signal,
        });

        const text = await res.text();
        let data: any = null;

        try {
            data = text ? JSON.parse(text) : null;
        } catch {
            data = { message: text || 'Request failed' };
        }

        if (!res.ok) {
            const errors = (data?.errors ?? {}) as Record<string, string[]>;
            const message =
                data?.message ||
                Object.values(errors)[0]?.[0] ||
                'Request failed';
            throw new Error(message as string);
        }

        return data as T;
    } finally {
        clearTimeout(timeoutId);
    }
}

export interface AuthUser {
    id: string;
    full_name: string;
    email: string;
    role?: string;
    profile_picture: string | null;
    about_me: string | null;
    primary_course: string | null;
    language: string | null;
    preferences: Record<string, any>;
    created_at: string;
    last_login_date: string | null;
    assigned_teacher_id?: string | null;
    assigned_teacher?: {
        id: string;
        full_name: string;
        email: string;
        primary_course?: string;
        about_me?: string;
        profile_picture?: string;
    } | null;
}

export interface AuthResponse {
    user: AuthUser;
    token: string;
}

export interface DashboardStats {
    documents_uploaded: number;
    summaries_generated: number;
    quizzes_completed: number;
    avg_quiz_score: number;
    study_time_hours: number;
    learning_streak: number;
}

export interface DashboardOverviewData {
    weekly_progress: Array<{ name: string; sessions: number }>;
    quiz_trend: Array<{ month: string; score: number }>;
    subject_performance: Array<{ subject: string; A: number; fullMark: number }>;
    weak_topics: Array<{ name: string; score: number }>;
    strong_topics: Array<{ name: string; score: number }>;
    study_goals: Array<{ id: number; title: string; progress: number; date: string }>;
    recent_activities: Array<{ id: number; type: string; title: string; status: string; score?: string; time: string }>;
    recommendations: Array<{ id: number; title: string; reason: string; urgency: string }>;
}

export interface DashboardStatsResponse {
    stats: DashboardStats;
    overview: DashboardOverviewData;
    user: {
        id: string;
        full_name: string;
        email: string;
    };
}

export interface Recommendation {
    id: number;
    topic: string;
    priority: 'High' | 'Medium' | 'Low';
    confidence: number;
    estimated_minutes: number;
    reason: string;
    action: 'quiz' | 'summary' | 'review';
    subject: string;
    document_id?: string;
    document_name?: string;
}

export interface StudyPlanItem {
    time: string;
    task: string;
    type: 'quiz' | 'summary' | 'review' | 'break';
    duration_mins: number;
}

export interface RecommendationsResponse {
    recommendations: Recommendation[];
    study_plan: StudyPlanItem[];
    focus_tip: string;
    ai_insight: string;
    summary: {
        total_docs: number;
        with_quiz: number;
        with_summary: number;
        avg_score: number;
        streak: number;
    };
}

export const api = {
    admin: {
        listUsers: (token: string) =>
            request<{ users: AuthUser[] }>('/admin/users', {}, token),
    },

    auth: {
        register: (body: {
            full_name: string;
            email: string;
            password: string;
            password_confirmation: string;
            role?: string;
            is_approved?: boolean;
        }) => request<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),

        login: (body: { email: string; password: string }) =>
            request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),

        logout: (token: string) =>
            request<{ message: string }>('/auth/logout', { method: 'POST' }, token),

        me: (token: string) => request<{ user: AuthUser }>('/auth/me', {}, token),
    },

    profile: {
        get: (token: string) => request<{ user: AuthUser }>('/profile', {}, token),

        update: (
            token: string,
            body: { full_name?: string; email?: string; profile_picture?: string; about_me?: string; primary_course?: string; language?: string; preferences?: Record<string, any> }
        ) =>
            request<{ message: string; user: AuthUser }>(
                '/profile',
                { method: 'PATCH', body: JSON.stringify(body) },
                token
            ),

        changePassword: (
            token: string,
            body: { current_password: string; password: string; password_confirmation: string }
        ) =>
            request<{ message: string }>(
                '/profile/password',
                { method: 'POST', body: JSON.stringify(body) },
                token
            ),
    },

    dashboard: {
        getStats: (token: string) =>
            request<DashboardStatsResponse>('/dashboard/stats', {}, token),

        updateStats: (
            token: string,
            body: Partial<DashboardStats>
        ) =>
            request<{ message: string; stats: DashboardStats }>(
                '/dashboard/stats',
                { method: 'PATCH', body: JSON.stringify(body) },
                token
            ),
    },

    recommendations: {
        generate: (token: string) =>
            request<RecommendationsResponse>('/recommendations/generate', { method: 'POST' }, token),
    },

    documents: {
        getAll: (token: string) =>
            request<{ documents: any[] }>('/documents', {}, token),

        generateSummary: (token: string, id: string) =>
            request<{ summary: string }>(`/documents/${id}/summary`, { method: 'POST' }, token),

        generateQuiz: (token: string, id: string, count: number, difficulty: string = 'medium', topic: string = '') =>
            request<{ quiz: Array<{ question: string; options: string[]; answer: string; explanation?: string }> }>(
                `/documents/${id}/quiz`,
                { method: 'POST', body: JSON.stringify({ count, difficulty, topic }) },
                token
            ),
    },

    teacher: {
        getStats: (token: string) =>
            request<{
                stats: {
                    active_students: number;
                    shared_materials: number;
                    classroom_quizzes: number;
                    quiz_attempts: number;
                    average_mastery: number;
                };
            }>('/teacher/stats', {}, token),

        getRoster: (token: string, category?: string) =>
            request<{
                students: Array<{
                    id: string;
                    name: string;
                    email: string;
                    category: string;
                    quizzesCompleted: number;
                    avgScore: number;
                    weakestTopic: string;
                    lastActive: string;
                }>;
                categories: string[];
            }>(`/teacher/roster${category ? `?category=${encodeURIComponent(category)}` : ''}`, {}, token),

        sendNudge: (token: string, studentId: string) =>
            request<{ message: string }>(`/teacher/nudge/${studentId}`, { method: 'POST' }, token),
    },
};
