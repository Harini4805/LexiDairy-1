import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Mic, 
  Book, 
  BarChart3, 
  Plus, 
  ChevronLeft, 
  Sparkles, 
  Calendar as CalendarIcon,
  Tag,
  Smile,
  CheckCircle2,
  Loader2,
  Trash2,
  Settings,
  Download,
  FileText,
  Table,
  Moon,
  Sun,
  Heart,
  Zap,
  Coffee,
  Lightbulb,
  Star,
  Archive,
  Eye,
  Filter,
  Flame,
  ArrowRight,
  X,
  Monitor,
  Palette,
  LogOut,
  Undo2,
  Users,
  MapPin,
  Image as ImageIcon,
  Video as VideoIcon,
  Upload,
  PlayCircle,
  ChevronDown,
  Edit,
  TrendingUp,
  Target,
  Briefcase,
  User,
  CheckSquare,
  Home,
  ArrowUpDown,
  FileJson,
  Menu,
  Clock,
  PlusCircle,
  Minus,
  Camera,
  Save,
  Ban,
  Lock,
  Unlock,
  Cloud,
  CloudOff,
  Folder,
  Layout,
  Smartphone,
  Bell,
  RefreshCw,
  Repeat,
  ShieldCheck,
  AlertTriangle,
  Check,
  QrCode,
  KeyRound,
  HelpCircle,
  Shield
} from 'lucide-react';
import QRCode from 'qrcode';
import VoiceRecorder from './components/VoiceRecorder';
import StatsChart from './components/StatsChart';
import MoodCalendar from './components/MoodCalendar';
import { analyzeJournalEntry, suggestTags } from './services/geminiService';
import { JournalEntry, ViewState, ChartDataPoint, Theme, JournalTemplate, MoodOption, MediaItem, Goal, UserProfile, Meeting } from './types';

const STORAGE_KEY = 'speak2journal_entries';
const THEME_KEY = 'speak2journal_theme';
const MOOD_CONFIG_KEY = 'speak2journal_mood_config';
const GOALS_KEY = 'speak2journal_goals';
const MEETINGS_KEY = 'speak2journal_meetings';
const PRO_MODE_KEY = 'speak2journal_pro_mode';
const USER_PROFILE_KEY = 'speak2journal_user_profile';
const PRO_PASSWORD_KEY = 'speak2journal_pro_password';
const PRO_SECURITY_QUESTION_KEY = 'speak2journal_pro_sec_q';
const PRO_SECURITY_ANSWER_KEY = 'speak2journal_pro_sec_a';
const BACKUP_CONFIG_KEY = 'speak2journal_backup_enabled';
const DRAFT_KEY = 'speak2journal_draft';

const DEFAULT_MOOD_OPTIONS: MoodOption[] = [
  { label: 'Happy', emoji: '😀', color: 'bg-green-100 text-green-600 border-green-200 hover:bg-green-200', calendarColor: 'bg-green-50 dark:bg-green-900/20', textColor: 'text-green-600 dark:text-green-400' },
  { label: 'Excited', emoji: '🤩', color: 'bg-yellow-100 text-yellow-600 border-yellow-200 hover:bg-yellow-200', calendarColor: 'bg-yellow-50 dark:bg-yellow-900/20', textColor: 'text-yellow-600 dark:text-yellow-400' },
  { label: 'Sad', emoji: '😔', color: 'bg-blue-100 text-blue-600 border-blue-200 hover:bg-blue-200', calendarColor: 'bg-blue-50 dark:bg-blue-900/20', textColor: 'text-blue-600 dark:text-blue-400' },
  { label: 'Angry', emoji: '😡', color: 'bg-red-100 text-red-600 border-red-200 hover:bg-red-200', calendarColor: 'bg-red-50 dark:bg-red-900/20', textColor: 'text-red-600 dark:text-red-400' },
  { label: 'Deeply Sad', emoji: '😢', color: 'bg-indigo-100 text-indigo-600 border-indigo-200 hover:bg-indigo-200', calendarColor: 'bg-indigo-50 dark:bg-indigo-900/20', textColor: 'text-indigo-600 dark:text-indigo-400' },
];

const REACTION_OPTIONS = [
  { id: 'like', label: 'Like', emoji: '👍' },
  { id: 'love', label: 'Love', emoji: '❤️' },
  { id: 'insightful', label: 'Insightful', emoji: '💡' },
  { id: 'funny', label: 'Funny', emoji: '😂' },
  { id: 'sad', label: 'Sad', emoji: '😢' },
  { id: 'celebrate', label: 'Celebrate', emoji: '🎉' },
];

const App: React.FC = () => {
  const [view, setView] = useState<ViewState>(ViewState.LANDING);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile>({ name: 'Guest User', email: '' });
  
  // Profile Editing State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [tempUserProfile, setTempUserProfile] = useState<UserProfile | null>(null);
  
  // Preferences
  const [themePreference, setThemePreference] = useState<Theme>('system');
  const [systemIsDark, setSystemIsDark] = useState(false);
  const [moodOptions, setMoodOptions] = useState<MoodOption[]>(DEFAULT_MOOD_OPTIONS);
  
  // Pro Mode & Security
  const [isProMode, setIsProMode] = useState(false);
  const [proPassword, setProPassword] = useState<string | null>(null);
  const [isProAuthenticated, setIsProAuthenticated] = useState(false);
  const [authInput, setAuthInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isSettingUpPassword, setIsSettingUpPassword] = useState(false);
  const [isForgotMode, setIsForgotMode] = useState(false);
  
  // Security Questions
  const [securityQuestion, setSecurityQuestion] = useState('');
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [storedSecurityQuestion, setStoredSecurityQuestion] = useState<string | null>(null);

  // Admin Mode
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState('');

  // Backup
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Creation State
  const [creationStep, setCreationStep] = useState<'MOOD' | 'RECORD'>('MOOD');
  const [currentText, setCurrentText] = useState('');
  const [entryTitle, setEntryTitle] = useState('');
  const [selectedMood, setSelectedMood] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [targetDate, setTargetDate] = useState<Date | null>(null); 
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [lastAutoSaved, setLastAutoSaved] = useState<Date | null>(null);
  
  // New Feature State: Tags & Media
  const [peopleTags, setPeopleTags] = useState('');
  const [locationTag, setLocationTag] = useState('');
  const [manualTagsString, setManualTagsString] = useState('');
  const [aiSuggestedTags, setAiSuggestedTags] = useState<string[]>([]);
  const [isSuggestingTags, setIsSuggestingTags] = useState(false);
  const [showTagSuggestions, setShowTagSuggestions] = useState(false);

  // QR Code State
  const [qrCodeUrl, setQrCodeUrl] = useState<string | null>(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  
  // Goals State
  const [newGoalText, setNewGoalText] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState<number>(1);
  const [goalReminderDate, setGoalReminderDate] = useState('');

  // Meetings State
  const [newMeetingTitle, setNewMeetingTitle] = useState('');
  const [newMeetingTime, setNewMeetingTime] = useState('');
  const [newMeetingReminder, setNewMeetingReminder] = useState(false);
  
  const [mediaFiles, setMediaFiles] = useState<MediaItem[]>([]);
  const [isLocating, setIsLocating] = useState(false);

  // Filter & Sort State
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [isTagMenuOpen, setIsTagMenuOpen] = useState(false);
  const [sortConfig, setSortConfig] = useState<{ field: 'date' | 'mood' | 'title', direction: 'asc' | 'desc' }>({ field: 'date', direction: 'desc' });
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);

  // Analytics Tab State
  const [statsTab, setStatsTab] = useState<'mood' | 'topics'>('mood');

  const [selectedEntry, setSelectedEntry] = useState<JournalEntry | null>(null);
  const [memoryEntry, setMemoryEntry] = useState<JournalEntry | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Tag Dropdown ref for click outside
  const tagMenuRef = useRef<HTMLDivElement>(null);
  const sortMenuRef = useRef<HTMLDivElement>(null);
  const manualTagInputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  // Click outside handler
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (suggestionsRef.current && !suggestionsRef.current.contains(event.target as Node) && 
          manualTagInputRef.current && !manualTagInputRef.current.contains(event.target as Node)) {
        setShowTagSuggestions(false);
      }
      if (tagMenuRef.current && !tagMenuRef.current.contains(event.target as Node)) {
        setIsTagMenuOpen(false);
      }
      if (sortMenuRef.current && !sortMenuRef.current.contains(event.target as Node)) {
        setIsSortMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Auto-Save Effect
  useEffect(() => {
    if (view !== ViewState.CREATE || (!currentText && !entryTitle && !selectedMood)) {
      return;
    }
    const timeoutId = setTimeout(() => {
      const draftData = {
        editingEntryId,
        currentText,
        entryTitle,
        selectedMood,
        peopleTags,
        locationTag,
        manualTagsString,
        mediaFiles,
        targetDate: targetDate ? targetDate.getTime() : null,
        timestamp: Date.now()
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draftData));
      setLastAutoSaved(new Date());
    }, 3000);
    return () => clearTimeout(timeoutId);
  }, [currentText, entryTitle, selectedMood, peopleTags, locationTag, manualTagsString, mediaFiles, editingEntryId, targetDate, view]);

  const allTags = useMemo(() => {
    const tags = new Set<string>();
    entries.forEach(e => {
      if (!e.isHidden && !e.isArchived) {
        e.analysis?.tags?.forEach(t => tags.add(t));
      }
    });
    return Array.from(tags).sort();
  }, [entries]);

  const isDarkMode = useMemo(() => {
    if (themePreference === 'system') {
      return systemIsDark;
    }
    return themePreference === 'dark';
  }, [themePreference, systemIsDark]);

  useEffect(() => {
    // Initial Load
    const loadData = () => {
      try {
        const savedEntries = localStorage.getItem(STORAGE_KEY);
        if (savedEntries) {
          const parsed = JSON.parse(savedEntries);
          setEntries(parsed);
          if (parsed.length > 0) checkForMemories(parsed);
        }

        const savedGoals = localStorage.getItem(GOALS_KEY);
        if (savedGoals) setGoals(JSON.parse(savedGoals));

        const savedMeetings = localStorage.getItem(MEETINGS_KEY);
        if (savedMeetings) setMeetings(JSON.parse(savedMeetings));
        
      } catch (e) {
        console.error("Failed to load initial data", e);
      }
    };
    loadData();

    const savedTheme = localStorage.getItem(THEME_KEY) as Theme | null;
    if (savedTheme) setThemePreference(savedTheme);

    const savedProMode = localStorage.getItem(PRO_MODE_KEY);
    if (savedProMode) setIsProMode(savedProMode === 'true');

    const savedProfile = localStorage.getItem(USER_PROFILE_KEY);
    if (savedProfile) {
      try { setUserProfile(JSON.parse(savedProfile)); } catch (e) { console.error("Failed to load user profile", e); }
    }

    const savedPassword = localStorage.getItem(PRO_PASSWORD_KEY);
    if (savedPassword) setProPassword(savedPassword);

    const savedSecQ = localStorage.getItem(PRO_SECURITY_QUESTION_KEY);
    if (savedSecQ) setStoredSecurityQuestion(savedSecQ);

    const savedBackup = localStorage.getItem(BACKUP_CONFIG_KEY);
    if (savedBackup) setAutoBackupEnabled(savedBackup === 'true');

    const savedMoodConfig = localStorage.getItem(MOOD_CONFIG_KEY);
    if (savedMoodConfig) {
      try { setMoodOptions(JSON.parse(savedMoodConfig)); } catch (e) { console.error("Failed to load mood config", e); }
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemIsDark(mediaQuery.matches);

    const handler = (e: MediaQueryListEvent) => setSystemIsDark(e.matches);
    mediaQuery.addEventListener('change', handler);
    
    if ('Notification' in window && Notification.permission !== 'granted' && Notification.permission !== 'denied') {
      Notification.requestPermission();
    }

    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  // Poll for meeting reminders
  useEffect(() => {
    if (!meetings.length) return;
    const checkReminders = () => {
      const now = Date.now();
      meetings.forEach(meeting => {
        if (meeting.reminderEnabled) {
          const timeDiff = meeting.startTime - now;
          if (timeDiff > 0 && timeDiff <= 15 * 60 * 1000) {
             if (!sessionStorage.getItem(`notified-${meeting.id}`)) {
                if ('Notification' in window && Notification.permission === 'granted') {
                   new Notification(`Meeting Reminder: ${meeting.title}`, {
                      body: `Starts at ${new Date(meeting.startTime).toLocaleTimeString()}`
                   });
                   sessionStorage.setItem(`notified-${meeting.id}`, 'true');
                }
             }
          }
        }
      });
    };
    const interval = setInterval(checkReminders, 60000);
    return () => clearInterval(interval);
  }, [meetings]);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); }, [entries]);
  useEffect(() => { localStorage.setItem(GOALS_KEY, JSON.stringify(goals)); }, [goals]);
  useEffect(() => { localStorage.setItem(MEETINGS_KEY, JSON.stringify(meetings)); }, [meetings]);
  useEffect(() => { localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(userProfile)); }, [userProfile]);
  useEffect(() => { localStorage.setItem(BACKUP_CONFIG_KEY, String(autoBackupEnabled)); }, [autoBackupEnabled]);

  useEffect(() => {
    if (view === ViewState.ADMIN_LOGIN || view === ViewState.ADMIN_DASHBOARD) return;

    if (isProMode && isProAuthenticated) {
      if (view === ViewState.LIST || view === ViewState.LANDING) {
        setView(ViewState.PRO_HOME);
      }
    } else if (isProMode && !isProAuthenticated) {
      // Auth handles view
    } else {
      if (view === ViewState.PRO_HOME || view === ViewState.PRO_MEETINGS) {
        setView(ViewState.LIST);
      }
    }
  }, [isProMode, isProAuthenticated, view]);

  const toggleProMode = () => {
    if (isProMode) {
      if (confirm("Disable Professional Mode and switch to Personal?")) {
        setIsProMode(false);
        setIsProAuthenticated(false);
        localStorage.setItem(PRO_MODE_KEY, 'false');
        setView(ViewState.LIST);
      }
    } else {
      if (!proPassword) {
         setIsSettingUpPassword(true);
      }
      setIsProMode(true);
      localStorage.setItem(PRO_MODE_KEY, 'true');
    }
  };

  const switchToPersonalMode = () => {
     if(confirm("Switch to Personal Mode?")) {
       setIsProMode(false);
       setIsProAuthenticated(false);
       localStorage.setItem(PRO_MODE_KEY, 'false'); 
       setView(ViewState.LIST); 
       setIsMobileMenuOpen(false); 
     }
  };

  const calculatePasswordStrength = (pwd: string) => {
    if (!pwd) return 0;
    let strength = 0;
    if (pwd.length >= 8) strength += 1;
    if (/[A-Z]/.test(pwd)) strength += 1;
    if (/[0-9]/.test(pwd)) strength += 1;
    if (/[^A-Za-z0-9]/.test(pwd)) strength += 1;
    return strength; 
  };

  const handleSetPassword = () => {
    if (authInput.length < 4) {
      setAuthError("Password must be at least 4 characters.");
      return;
    }
    if (!securityQuestion.trim() || !securityAnswer.trim()) {
      setAuthError("Please complete the security question and answer.");
      return;
    }

    setProPassword(authInput);
    localStorage.setItem(PRO_PASSWORD_KEY, authInput);
    
    // Save Security Details
    localStorage.setItem(PRO_SECURITY_QUESTION_KEY, securityQuestion);
    localStorage.setItem(PRO_SECURITY_ANSWER_KEY, securityAnswer);
    setStoredSecurityQuestion(securityQuestion);

    setIsProAuthenticated(true);
    setIsSettingUpPassword(false);
    setAuthInput('');
    setAuthError('');
    setSecurityQuestion('');
    setSecurityAnswer('');
    setView(ViewState.PRO_HOME);
  };

  const handleProLogin = () => {
    if (authInput === proPassword) {
      setIsProAuthenticated(true);
      setAuthInput('');
      setAuthError('');
      setView(ViewState.PRO_HOME);
    } else {
      setAuthError("Incorrect password.");
    }
  };

  const handleVerifySecurityAnswer = () => {
    const savedAnswer = localStorage.getItem(PRO_SECURITY_ANSWER_KEY);
    if (savedAnswer && securityAnswer.trim().toLowerCase() === savedAnswer.toLowerCase()) {
      setIsForgotMode(false);
      setIsSettingUpPassword(true); // Allow resetting/changing password
      setAuthError('');
      setAuthInput('');
      // Pre-fill existing question for convenience, but clear answer
      const q = localStorage.getItem(PRO_SECURITY_QUESTION_KEY);
      if(q) setSecurityQuestion(q);
      setSecurityAnswer('');
    } else {
      setAuthError("Incorrect answer.");
    }
  };

  const handleAdminLogin = () => {
    if (adminUsername === 'admin' && adminPassword === 'admin123') {
        setIsAdminAuthenticated(true);
        setView(ViewState.ADMIN_DASHBOARD);
        setAdminError('');
    } else {
        setAdminError('Invalid credentials');
    }
  };

  const handleAvatarUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!isEditingProfile && event.target.files) return; 
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        if (e.target?.result && tempUserProfile) {
          setTempUserProfile(prev => prev ? ({ ...prev, avatar: e.target!.result as string }) : null);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const startEditingProfile = () => {
    setTempUserProfile(userProfile);
    setIsEditingProfile(true);
  };

  const cancelEditingProfile = () => {
    setTempUserProfile(null);
    setIsEditingProfile(false);
  };

  const saveProfile = () => {
    if (tempUserProfile) {
      setUserProfile(tempUserProfile);
      setIsEditingProfile(false);
      setTempUserProfile(null);
    }
  };

  const getMoodStyle = (label: string | undefined) => {
    if (!label) return null;
    return moodOptions.find(m => m.label === label);
  };

  const currentStreak = useMemo(() => {
    if (entries.length === 0) return 0;
    const sorted = [...entries].filter(e => !e.isHidden && !e.isArchived).sort((a, b) => b.createdAt - a.createdAt);
    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let lastDate = today;
    const hasEntryToday = sorted.some(e => {
      const d = new Date(e.createdAt);
      d.setHours(0,0,0,0);
      return d.getTime() === today.getTime();
    });
    if (!hasEntryToday) {
       lastDate.setDate(lastDate.getDate() - 1);
    }
    const uniqueDates = new Set(sorted.map(e => new Date(e.createdAt).setHours(0,0,0,0)));
    let checkDate = new Date();
    checkDate.setHours(0,0,0,0);
    if (!hasEntryToday) checkDate.setDate(checkDate.getDate() - 1);
    while (uniqueDates.has(checkDate.getTime())) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    }
    return streak;
  }, [entries]);

  const checkForMemories = (loadedEntries: JournalEntry[]) => {
    const validEntries = loadedEntries.filter(e => !e.isHidden && !e.isArchived);
    if (validEntries.length === 0) return;
    const today = new Date();
    const oneYearAgo = validEntries.find(e => {
      const d = new Date(e.createdAt);
      return d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() !== today.getFullYear();
    });
    if (oneYearAgo) {
      setMemoryEntry(oneYearAgo);
      return;
    }
    if (Math.random() > 0.7 && validEntries.length > 5) {
       const random = validEntries[Math.floor(Math.random() * validEntries.length)];
       setMemoryEntry(random);
    }
  };

  const startNewEntry = (date?: Date) => {
    const savedDraft = localStorage.getItem(DRAFT_KEY);
    if (savedDraft) {
      try {
        const draft = JSON.parse(savedDraft);
        if (confirm("You have an unsaved draft. Would you like to restore it?")) {
           setEditingEntryId(draft.editingEntryId);
           setCurrentText(draft.currentText || '');
           setEntryTitle(draft.entryTitle || '');
           setSelectedMood(draft.selectedMood || '');
           setPeopleTags(draft.peopleTags || '');
           setLocationTag(draft.locationTag || '');
           setManualTagsString(draft.manualTagsString || '');
           setMediaFiles(draft.mediaFiles || []);
           setTargetDate(draft.targetDate ? new Date(draft.targetDate) : (date || null));
           setCreationStep(draft.currentText || draft.selectedMood ? 'RECORD' : 'MOOD');
           setView(ViewState.CREATE);
           setIsMobileMenuOpen(false);
           return;
        } else {
           localStorage.removeItem(DRAFT_KEY);
           setLastAutoSaved(null);
        }
      } catch(e) {
        console.error("Failed to parse draft", e);
      }
    }

    setEditingEntryId(null);
    setCurrentText('');
    setEntryTitle('');
    setSelectedMood('');
    setPeopleTags('');
    setLocationTag('');
    setManualTagsString('');
    setAiSuggestedTags([]);
    setMediaFiles([]);
    setTargetDate(date || null);
    setCreationStep(isProMode ? 'RECORD' : 'MOOD'); 
    setView(ViewState.CREATE);
    setIsMobileMenuOpen(false);
    setLastAutoSaved(null);
  };

  const handleEditEntry = (entry: JournalEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingEntryId(entry.id);
    setCurrentText(entry.rawContent);
    setEntryTitle(entry.analysis?.title || '');
    setSelectedMood(entry.analysis?.mood || '');
    setPeopleTags((entry.people || []).join(', '));
    setLocationTag(entry.location || '');
    setManualTagsString((entry.analysis?.tags || []).join(', '));
    setMediaFiles(entry.media || []);
    setTargetDate(new Date(entry.createdAt));
    setCreationStep('RECORD');
    setView(ViewState.CREATE);
    setLastAutoSaved(null);
  };

  const handleMoodSelection = (mood: string) => {
    setSelectedMood(mood);
    setCreationStep('RECORD');
  };

  const handleLocationDetection = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        setLocationTag(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
        setIsLocating(false);
    }, (err) => {
        console.error(err);
        alert("Unable to retrieve your location");
        setIsLocating(false);
    });
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;
    Array.from(files).forEach((file: File) => {
       const reader = new FileReader();
       reader.onload = (e) => {
         if (e.target?.result) {
           setMediaFiles(prev => [...prev, {
             id: Date.now() + Math.random().toString(),
             type: file.type.startsWith('video') ? 'video' : 'image',
             url: e.target!.result as string,
             name: file.name
           }]);
         }
       };
       reader.readAsDataURL(file);
    });
  };

  const handleRemoveMedia = (id: string) => {
    setMediaFiles(prev => prev.filter(m => m.id !== id));
  };

  const handleSuggestTags = async () => {
    if (!currentText.trim()) return;
    setIsSuggestingTags(true);
    try {
      const suggestions = await suggestTags(currentText);
      const existing = manualTagsString.split(',').map(t => t.trim().toLowerCase());
      const filtered = suggestions.filter(s => !existing.includes(s.toLowerCase()));
      setAiSuggestedTags(filtered);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSuggestingTags(false);
    }
  };

  const handleAddSuggestedTag = (tag: string) => {
    const currentTags = manualTagsString.split(',').map(t => t.trim()).filter(Boolean);
    if (!currentTags.some(t => t.toLowerCase() === tag.toLowerCase())) {
      const newValue = currentTags.length > 0 ? `${manualTagsString}, ${tag}` : tag;
      setManualTagsString(newValue);
      setAiSuggestedTags(prev => prev.filter(t => t !== tag));
    }
  };

  const handleReaction = async (id: string, reactionEmoji: string) => {
    const updatedEntries = entries.map(entry => {
      if (entry.id === id) {
        return { ...entry, reaction: entry.reaction === reactionEmoji ? undefined : reactionEmoji };
      }
      return entry;
    });
    setEntries(updatedEntries);
  };

  const handleGenerateQr = async (entry: JournalEntry) => {
    const text = `Title: ${entry.analysis?.title || 'Untitled'}\nDate: ${new Date(entry.createdAt).toLocaleDateString()}\n\n${entry.analysis?.refinedContent || entry.rawContent}`;
    try {
        const url = await QRCode.toDataURL(text);
        setQrCodeUrl(url);
        setIsQrModalOpen(true);
    } catch (err) {
        console.error("QR Generation failed", err);
        alert("Could not generate QR code.");
    }
  };

  const handleSaveEntry = async () => {
    if (!currentText.trim()) return;

    if (editingEntryId) {
      const confirmSave = window.confirm("Are you sure you want to overwrite this entry?");
      if (!confirmSave) return;
    }

    setIsProcessing(true);
    try {
      const analysis = await analyzeJournalEntry(currentText);
      
      if (entryTitle.trim()) analysis.title = entryTitle.trim();
      if (selectedMood) analysis.mood = selectedMood;

      const manualTags = manualTagsString.split(',').map(s => s.trim()).filter(Boolean);
      const combinedTags = Array.from(new Set([...manualTags, ...(analysis.tags || [])]));
      analysis.tags = combinedTags;

      const newEntry: JournalEntry = {
        id: editingEntryId || crypto.randomUUID(),
        createdAt: targetDate ? targetDate.getTime() : Date.now(),
        rawContent: currentText,
        analysis: analysis,
        people: peopleTags.split(',').map(s => s.trim()).filter(Boolean),
        location: locationTag,
        media: mediaFiles,
        isFavorite: editingEntryId ? entries.find(e => e.id === editingEntryId)?.isFavorite : false,
        isHidden: false,
        isArchived: false,
        reaction: editingEntryId ? entries.find(e => e.id === editingEntryId)?.reaction : undefined
      };

      setEntries(prev => {
        if (editingEntryId) {
          return prev.map(e => e.id === editingEntryId ? newEntry : e);
        }
        return [newEntry, ...prev];
      });
      
      if (autoBackupEnabled) {
          setIsSyncing(true);
          setTimeout(() => setIsSyncing(false), 2000); 
      }

      localStorage.removeItem(DRAFT_KEY);
      setLastAutoSaved(null);
      
      setView(isProMode ? ViewState.PRO_HOME : ViewState.LIST);
      setEditingEntryId(null);
    } catch (e) {
      console.error(e);
      alert("Error saving entry. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteEntry = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (window.confirm("Are you sure you want to delete this entry? This action cannot be undone.")) {
      setEntries(prev => prev.filter(e => e.id !== id));
      if (selectedEntry?.id === id) setSelectedEntry(null);
      if (view === ViewState.VIEW) setView(isProMode ? ViewState.PRO_HOME : ViewState.LIST);
    }
  };

  const handleArchiveEntry = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updatedEntries = entries.map(entry => 
      entry.id === id ? { ...entry, isArchived: !entry.isArchived } : entry
    );
    setEntries(updatedEntries);
    
    if (selectedEntry?.id === id && view === ViewState.VIEW) {
        setView(isProMode ? ViewState.PRO_HOME : ViewState.LIST); 
    }
  };

  const toggleFavorite = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updatedEntries = entries.map(entry => 
      entry.id === id ? { ...entry, isFavorite: !entry.isFavorite } : entry
    );
    setEntries(updatedEntries);
  };

  const handleAddGoal = async () => {
    if(!newGoalText.trim()) return;
    const reminderTime = goalReminderDate ? new Date(goalReminderDate).getTime() : undefined;
    
    const newGoal: Goal = {
      id: crypto.randomUUID(),
      text: newGoalText.trim(),
      completed: false,
      createdAt: Date.now(),
      target: newGoalTarget > 0 ? newGoalTarget : 1,
      progress: 0,
      reminderTime
    };
    setGoals(prev => [newGoal, ...prev]);
    setNewGoalText('');
    setNewGoalTarget(1);
    setGoalReminderDate('');
  };

  const incrementGoalProgress = async (id: string) => {
    setGoals(prev => prev.map(g => {
        if (g.id === id) {
            const newProgress = g.progress + 1;
            const isCompleted = newProgress >= g.target;
            return { ...g, progress: newProgress, completed: isCompleted };
        }
        return g;
    }));
  };

  const deleteGoal = async (id: string) => {
    if (confirm("Delete this goal?")) {
        setGoals(prev => prev.filter(g => g.id !== id));
    }
  };

  const handleAddMeeting = async () => {
    if(!newMeetingTitle.trim() || !newMeetingTime) return;
    const newMeeting: Meeting = {
       id: crypto.randomUUID(),
       title: newMeetingTitle.trim(),
       startTime: new Date(newMeetingTime).getTime(),
       durationMinutes: 60,
       reminderEnabled: newMeetingReminder
    };
    setMeetings(prev => [...prev, newMeeting].sort((a,b) => a.startTime - b.startTime));
    setNewMeetingTitle('');
    setNewMeetingTime('');
    setNewMeetingReminder(false);
  };

  const deleteMeeting = async (id: string) => {
    if(confirm("Cancel this meeting?")) {
      setMeetings(prev => prev.filter(m => m.id !== id));
    }
  };

  const handleExport = (format: 'json' | 'csv') => {
    let content = '';
    let mimeType = '';
    let extension = '';

    if (format === 'json') {
      content = JSON.stringify(entries, null, 2);
      mimeType = 'application/json';
      extension = 'json';
    } else {
      const headers = ['Date', 'Title', 'Content', 'Mood', 'Sentiment', 'Tags', 'People', 'Location'];
      const rows = entries.map(e => [
        new Date(e.createdAt).toISOString(),
        `"${(e.analysis?.title || '').replace(/"/g, '""')}"`,
        `"${(e.analysis?.refinedContent || e.rawContent).replace(/"/g, '""').replace(/\n/g, ' ')}"`,
        `"${(e.analysis?.mood || '').replace(/"/g, '""')}"`,
        e.analysis?.sentimentScore || 50,
        `"${(e.analysis?.tags || []).join(', ').replace(/"/g, '""')}"`,
        `"${(e.people || []).join(', ').replace(/"/g, '""')}"`,
        `"${(e.location || '').replace(/"/g, '""')}"`
      ]);
      content = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      mimeType = 'text/csv';
      extension = 'csv';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `speak2journal_export_${new Date().toISOString().split('T')[0]}.${extension}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredEntries = useMemo(() => {
    const result = entries.filter(e => {
      if (e.isHidden) return false;
      if (e.isArchived) return false;
      if (showFavoritesOnly && !e.isFavorite) return false;
      if (selectedTag && !e.analysis?.tags?.includes(selectedTag)) return false;
      return true;
    });

    return result.sort((a, b) => {
      let comparison = 0;
      if (sortConfig.field === 'date') {
        comparison = a.createdAt - b.createdAt;
      } else if (sortConfig.field === 'title') {
        const tA = a.analysis?.title || 'Untitled';
        const tB = b.analysis?.title || 'Untitled';
        comparison = tA.localeCompare(tB);
      } else if (sortConfig.field === 'mood') {
        const mA = a.analysis?.mood || 'Neutral';
        const mB = b.analysis?.mood || 'Neutral';
        comparison = mA.localeCompare(mB);
      }
      return sortConfig.direction === 'asc' ? comparison : -comparison;
    });
  }, [entries, showFavoritesOnly, selectedTag, sortConfig]);

  const archivedEntries = useMemo(() => {
    return entries.filter(e => e.isArchived && !e.isHidden).sort((a, b) => b.createdAt - a.createdAt);
  }, [entries]);

  const statsData: ChartDataPoint[] = useMemo(() => {
    return entries
      .filter(e => !e.isHidden && !e.isArchived && e.analysis?.sentimentScore !== undefined)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map(e => ({
        date: new Date(e.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        score: e.analysis?.sentimentScore || 50,
        mood: e.analysis?.mood || 'Neutral'
      }));
  }, [entries]);

  const handleSignOut = () => {
    if (confirm("Sign out? This will return you to the landing page.")) {
      setIsProAuthenticated(false);
      setView(ViewState.LANDING);
      setIsMobileMenuOpen(false);
    }
  };

  const renderLanding = () => (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-4 space-y-8 animate-in fade-in duration-500">
      <div className="text-center space-y-4 max-w-2xl">
        <div className="inline-flex items-center justify-center p-4 bg-indigo-100 dark:bg-indigo-900/30 rounded-full mb-2">
          <Mic size={48} className="text-indigo-600 dark:text-indigo-400" />
        </div>
        <h1 className="text-4xl md:text-5xl font-extrabold text-slate-800 dark:text-white tracking-tight">
          Speak2Journal
        </h1>
        <p className="text-lg md:text-xl text-slate-600 dark:text-slate-300">
          Effortless voice-first journaling for busy professionals. <br className="hidden md:block"/>
          Capture thoughts instantly and let AI organize them.
        </p>
      </div>

      <button
        onClick={() => setView(ViewState.LIST)}
        className="group relative flex items-center gap-3 bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-2xl text-lg font-semibold shadow-xl transition-all hover:scale-105 active:scale-95"
      >
        <Mic className="animate-pulse" />
        <span>Start Journaling</span>
        <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
      </button>

      {memoryEntry && (
        <div className="mt-8 max-w-md w-full bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-lg border border-slate-100 dark:border-slate-700 cursor-pointer hover:border-indigo-300 transition-colors"
             onClick={() => { setSelectedEntry(memoryEntry); setView(ViewState.VIEW); }}>
           <div className="flex items-center gap-2 mb-3 text-indigo-600 dark:text-indigo-400 font-medium">
              <Sparkles size={18} />
              <span>Memory Lane</span>
           </div>
           <p className="text-slate-500 dark:text-slate-400 text-sm mb-2">From {new Date(memoryEntry.createdAt).toLocaleDateString()}:</p>
           <h3 className="text-lg font-semibold text-slate-800 dark:text-white line-clamp-1">{memoryEntry.analysis?.title}</h3>
           <p className="text-slate-500 dark:text-slate-400 text-sm line-clamp-2 mt-1 italic">
             "{memoryEntry.rawContent}"
           </p>
        </div>
      )}
    </div>
  );

  const renderAdminLogin = () => (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-100 dark:bg-slate-900 px-4">
       <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-700">
          <div className="flex justify-center mb-6">
             <div className="p-4 bg-red-100 dark:bg-red-900/30 rounded-full">
                <Shield size={40} className="text-red-600 dark:text-red-400" />
             </div>
          </div>
          <h2 className="text-2xl font-bold text-center text-slate-800 dark:text-white mb-2">Admin Portal</h2>
          <p className="text-center text-slate-500 dark:text-slate-400 mb-6">Restricted Access</p>
          
          <div className="space-y-4">
             <input 
               type="text"
               value={adminUsername}
               onChange={(e) => { setAdminUsername(e.target.value); setAdminError(''); }}
               placeholder="Username"
               className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-sm"
             />
             <input 
               type="password"
               value={adminPassword}
               onChange={(e) => { setAdminPassword(e.target.value); setAdminError(''); }}
               placeholder="Password"
               className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-red-500 shadow-sm"
               onKeyDown={(e) => e.key === 'Enter' && handleAdminLogin()}
             />
             {adminError && <p className="text-red-500 text-sm text-center">{adminError}</p>}
             
             <button 
               onClick={handleAdminLogin}
               className="w-full bg-red-600 hover:bg-red-700 text-white rounded-xl py-3 font-semibold shadow-md transition-all"
             >
               Login as Admin
             </button>
             
             <button 
                onClick={() => setView(ViewState.LIST)}
                className="w-full text-slate-500 dark:text-slate-400 text-sm hover:underline mt-2"
             >
               Back to App
             </button>
          </div>
       </div>
    </div>
  );

  const renderAdminDashboard = () => (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 p-8">
       <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
             <Shield className="text-red-600"/> Admin Dashboard
          </h1>
          <button 
             onClick={() => { setIsAdminAuthenticated(false); setView(ViewState.LIST); }}
             className="px-4 py-2 bg-slate-200 dark:bg-slate-800 rounded-lg text-sm font-medium hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
          >
             Exit Admin
          </button>
       </div>

       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
             <h3 className="text-slate-500 text-sm font-medium uppercase mb-2">Total Entries</h3>
             <p className="text-3xl font-bold text-slate-800 dark:text-white">{entries.length}</p>
          </div>
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
             <h3 className="text-slate-500 text-sm font-medium uppercase mb-2">Total Users</h3>
             <p className="text-3xl font-bold text-slate-800 dark:text-white">1</p>
          </div>
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
             <h3 className="text-slate-500 text-sm font-medium uppercase mb-2">Active Goals</h3>
             <p className="text-3xl font-bold text-slate-800 dark:text-white">{goals.filter(g => !g.completed).length}</p>
          </div>
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
             <h3 className="text-slate-500 text-sm font-medium uppercase mb-2">Scheduled Meetings</h3>
             <p className="text-3xl font-bold text-slate-800 dark:text-white">{meetings.length}</p>
          </div>
       </div>

       <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
          <h2 className="text-xl font-bold text-slate-800 dark:text-white mb-4">System Status</h2>
          <div className="space-y-4">
             <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                <span className="text-slate-600 dark:text-slate-300">Database Status</span>
                <span className="text-green-500 font-medium flex items-center gap-1"><div className="w-2 h-2 bg-green-500 rounded-full"/> Online (Local)</span>
             </div>
             <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                <span className="text-slate-600 dark:text-slate-300">API Latency</span>
                <span className="text-slate-800 dark:text-white font-medium">45ms</span>
             </div>
             <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                <span className="text-slate-600 dark:text-slate-300">Last Backup</span>
                <span className="text-slate-800 dark:text-white font-medium">2 hours ago</span>
             </div>
          </div>
       </div>
    </div>
  );

  const renderProAuth = () => {
    if (isForgotMode) {
      return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-slate-100 dark:bg-slate-900 px-4">
          <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-700">
             <div className="flex justify-center mb-6">
                <div className="p-4 bg-orange-100 dark:bg-orange-900/30 rounded-full">
                   <KeyRound size={40} className="text-orange-600 dark:text-orange-400" />
                </div>
             </div>
             <h2 className="text-2xl font-bold text-center text-slate-800 dark:text-white mb-2">Recover Access</h2>
             <p className="text-center text-slate-500 dark:text-slate-400 mb-6">Answer your security question to reset your password.</p>
             
             {storedSecurityQuestion ? (
                <div className="space-y-4">
                   <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-center">
                      <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Security Question:</p>
                      <p className="font-medium text-slate-800 dark:text-white">{storedSecurityQuestion}</p>
                   </div>
                   <input 
                     type="text"
                     value={securityAnswer}
                     onChange={(e) => {
                       setSecurityAnswer(e.target.value);
                       setAuthError('');
                     }}
                     placeholder="Enter your answer"
                     className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
                     onKeyDown={(e) => e.key === 'Enter' && handleVerifySecurityAnswer()}
                   />
                   {authError && <p className="text-red-500 text-sm text-center">{authError}</p>}
                   <button 
                     onClick={handleVerifySecurityAnswer}
                     className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-3 font-semibold shadow-md transition-all"
                   >
                     Verify Answer
                   </button>
                   <button 
                      onClick={() => { setIsForgotMode(false); setAuthError(''); }}
                      className="w-full text-slate-500 dark:text-slate-400 text-sm hover:underline"
                   >
                     Back to Login
                   </button>
                </div>
             ) : (
                <div className="text-center">
                   <p className="text-red-500 mb-4">No security question set. Cannot recover password.</p>
                   <button 
                      onClick={() => setView(ViewState.LIST)}
                      className="w-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white rounded-xl py-3 font-semibold"
                   >
                     Return to Personal Journal
                   </button>
                </div>
             )}
          </div>
        </div>
      );
    }

    const strength = calculatePasswordStrength(authInput);
    const strengthColor = strength < 2 ? 'bg-red-500' : strength < 3 ? 'bg-yellow-500' : 'bg-green-500';
    const strengthWidth = strength === 0 ? '0%' : strength === 1 ? '25%' : strength === 2 ? '50%' : strength === 3 ? '75%' : '100%';

    return (
     <div className="flex flex-col items-center justify-center min-h-screen bg-slate-100 dark:bg-slate-900 px-4">
        <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-700">
           <div className="flex justify-center mb-6">
              <div className="p-4 bg-indigo-100 dark:bg-indigo-900/30 rounded-full">
                 <Briefcase size={40} className="text-indigo-600 dark:text-indigo-400" />
              </div>
           </div>
           <h2 className="text-2xl font-bold text-center text-slate-800 dark:text-white mb-2">
             {isSettingUpPassword ? "Set Up Professional Mode" : "Professional Access"}
           </h2>
           <p className="text-center text-slate-500 dark:text-slate-400 mb-6">
             {isSettingUpPassword 
               ? "Create a secure password and security question." 
               : "Enter your password to access your confidential workspace."}
           </p>
           
           <div className="space-y-4">
              <div>
                 <input 
                   type="password"
                   value={authInput}
                   onChange={(e) => {
                     setAuthInput(e.target.value);
                     setAuthError('');
                   }}
                   placeholder={isSettingUpPassword ? "Create Password" : "Enter Password"}
                   className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
                   onKeyDown={(e) => e.key === 'Enter' && (isSettingUpPassword ? handleSetPassword() : handleProLogin())}
                 />
                 {isSettingUpPassword && (
                    <div className="mt-2 h-1 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mb-2">
                       <div className={`h-full ${strengthColor} transition-all duration-300`} style={{ width: strengthWidth }} />
                    </div>
                 )}
              </div>

              {isSettingUpPassword && (
                <>
                  <div className="relative">
                     <HelpCircle className="absolute top-3 left-3 text-slate-400" size={18} />
                     <input 
                       type="text"
                       value={securityQuestion}
                       onChange={(e) => setSecurityQuestion(e.target.value)}
                       placeholder="Security Question (e.g. First Pet)"
                       className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
                     />
                  </div>
                  <div className="relative">
                     <KeyRound className="absolute top-3 left-3 text-slate-400" size={18} />
                     <input 
                       type="text"
                       value={securityAnswer}
                       onChange={(e) => setSecurityAnswer(e.target.value)}
                       placeholder="Security Answer"
                       className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm"
                     />
                  </div>
                </>
              )}

              {authError && <p className="text-red-500 text-sm text-center">{authError}</p>}
              
              <button 
                onClick={isSettingUpPassword ? handleSetPassword : handleProLogin}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-3 font-semibold shadow-md transition-all"
              >
                {isSettingUpPassword ? "Set Password & Enter" : "Login"}
              </button>
              
              {!isSettingUpPassword && (
                <div className="flex justify-between items-center text-sm pt-2">
                   <button 
                      onClick={() => setView(ViewState.LIST)}
                      className="text-slate-500 dark:text-slate-400 hover:underline"
                   >
                     Exit
                   </button>
                   <button 
                      onClick={() => { setIsForgotMode(true); setAuthError(''); setSecurityAnswer(''); }}
                      className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                   >
                     Forgot Password?
                   </button>
                </div>
              )}
           </div>
        </div>
     </div>
    );
  };

  const renderProHome = () => (
    <div className="w-full h-full flex flex-col bg-slate-50 dark:bg-slate-950 animate-in fade-in duration-300">
      {/* Mobile Header */}
      <div className="md:hidden flex justify-between items-center p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
         <span className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
            <Briefcase className="text-indigo-600" size={20}/> Professional
         </span>
         <button onClick={() => setIsMobileMenuOpen(true)} className="text-slate-500">
            <Menu size={24} />
         </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-8">
        <div className="max-w-5xl mx-auto">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">Professional Notes</h1>
              <p className="text-slate-500 dark:text-slate-400 mt-1">Organize your work thoughts efficiently.</p>
            </div>
            <button 
               onClick={() => startNewEntry()}
               className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-medium shadow-md flex items-center gap-2"
            >
              <Plus size={18} /> New Note
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
             {filteredEntries.map(entry => (
               <div key={entry.id} className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all group relative">
                  <div className="flex justify-between items-start mb-4">
                     <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider bg-indigo-50 dark:bg-indigo-900/20 px-2 py-1 rounded-md">
                       {new Date(entry.createdAt).toLocaleDateString()}
                     </span>
                     <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={(e) => handleEditEntry(entry, e)}
                          className="p-1.5 text-slate-400 hover:text-indigo-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                        >
                           <Edit size={16} />
                        </button>
                        <button 
                          onClick={(e) => handleDeleteEntry(entry.id, e)}
                          className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                        >
                           <Trash2 size={16} />
                        </button>
                     </div>
                  </div>
                  <h3 
                    onClick={() => { setSelectedEntry(entry); setView(ViewState.VIEW); }}
                    className="text-lg font-bold text-slate-800 dark:text-white mb-2 cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400"
                  >
                    {entry.analysis?.title || "Untitled Note"}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 text-sm line-clamp-4 leading-relaxed">
                    {entry.analysis?.refinedContent || entry.rawContent}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                     {entry.analysis?.tags?.slice(0, 3).map(tag => (
                        <span key={tag} className="text-xs text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">#{tag}</span>
                     ))}
                  </div>
               </div>
             ))}
             {filteredEntries.length === 0 && (
                <div className="col-span-full py-12 text-center text-slate-500 dark:text-slate-400 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                   <p>No notes found in your professional workspace.</p>
                </div>
             )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderProMeetings = () => (
    <div className="w-full h-full flex flex-col bg-slate-50 dark:bg-slate-950 animate-in fade-in duration-300">
       <div className="md:hidden flex justify-between items-center p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
         <span className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
            <Briefcase className="text-indigo-600" size={20}/> Meetings
         </span>
         <button onClick={() => setIsMobileMenuOpen(true)} className="text-slate-500">
            <Menu size={24} />
         </button>
      </div>

       <div className="flex-1 overflow-y-auto p-4 md:p-8">
         <div className="max-w-4xl mx-auto space-y-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">Meeting Schedule</h1>
                <p className="text-slate-500 dark:text-slate-400 mt-1">Track upcoming meetings and set reminders.</p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
               <h3 className="text-lg font-semibold mb-4 text-slate-800 dark:text-white">Schedule New Meeting</h3>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <input 
                    type="text"
                    placeholder="Meeting Title"
                    value={newMeetingTitle}
                    onChange={(e) => setNewMeetingTitle(e.target.value)}
                    className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <input 
                    type="datetime-local"
                    value={newMeetingTime}
                    onChange={(e) => setNewMeetingTime(e.target.value)}
                    className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
               </div>
               <div className="flex items-center gap-2 mb-4">
                 <input 
                   type="checkbox" 
                   id="meetingReminder"
                   checked={newMeetingReminder}
                   onChange={(e) => setNewMeetingReminder(e.target.checked)}
                   className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                 />
                 <label htmlFor="meetingReminder" className="text-sm text-slate-700 dark:text-slate-300">Set reminder (15 mins before)</label>
               </div>
               <button 
                 onClick={handleAddMeeting}
                 className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-medium transition-colors"
               >
                 Add Meeting
               </button>
            </div>

            <div className="space-y-4">
               {meetings.length === 0 ? (
                 <p className="text-center text-slate-500 py-8">No upcoming meetings scheduled.</p>
               ) : (
                 meetings.map(meeting => (
                   <div key={meeting.id} className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 flex justify-between items-center group">
                      <div className="flex items-start gap-4">
                         <div className="bg-indigo-50 dark:bg-indigo-900/30 p-3 rounded-lg text-center min-w-[60px]">
                            <span className="block text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase">{new Date(meeting.startTime).toLocaleDateString(undefined, {month:'short'})}</span>
                            <span className="block text-xl font-bold text-slate-900 dark:text-white">{new Date(meeting.startTime).getDate()}</span>
                         </div>
                         <div>
                            <h4 className="font-bold text-slate-800 dark:text-white text-lg">{meeting.title}</h4>
                            <p className="text-slate-500 dark:text-slate-400 text-sm flex items-center gap-2">
                               <Clock size={14}/> {new Date(meeting.startTime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                               {meeting.reminderEnabled && <span className="text-xs bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400 px-1.5 py-0.5 rounded-md flex items-center gap-1"><Bell size={10}/> Reminder</span>}
                            </p>
                         </div>
                      </div>
                      <button 
                        onClick={() => deleteMeeting(meeting.id)}
                        className="text-slate-400 hover:text-red-500 p-2 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                         <Trash2 size={18}/>
                      </button>
                   </div>
                 ))
               )}
            </div>
         </div>
       </div>
    </div>
  );

  const renderList = () => (
    <div className="w-full max-w-3xl mx-auto space-y-6 pb-24 animate-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between sticky top-0 bg-slate-50/80 dark:bg-slate-900/80 backdrop-blur-md py-4 z-10 px-1">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Your Journal</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
             {filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'} • {currentStreak} day streak
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => startNewEntry()} className="p-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-md sm:hidden">
            <Plus size={20} />
          </button>
          <button onClick={() => startNewEntry()} className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-sm text-sm font-medium">
            <Plus size={16} /> <span>New Entry</span>
          </button>
          <div className="relative" ref={sortMenuRef}>
             <button onClick={() => setIsSortMenuOpen(!isSortMenuOpen)} className="p-2 rounded-lg border bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
               <ArrowUpDown size={18} />
             </button>
             {isSortMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 z-50 overflow-hidden">
                   <button onClick={() => setSortConfig({field: 'date', direction: 'desc'})} className="block w-full text-left px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-700">Newest First</button>
                   <button onClick={() => setSortConfig({field: 'date', direction: 'asc'})} className="block w-full text-left px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-700">Oldest First</button>
                </div>
             )}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {filteredEntries.length === 0 ? (
          <div className="text-center py-20 bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
             <Book size={32} className="mx-auto text-slate-400 mb-4" />
             <p className="text-slate-500">No entries found.</p>
          </div>
        ) : (
          filteredEntries.map(entry => {
            const moodStyle = getMoodStyle(entry.analysis?.mood);
            return (
              <div key={entry.id} onClick={() => { setSelectedEntry(entry); setView(ViewState.VIEW); }} className="group relative bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-700 hover:shadow-md transition-all cursor-pointer">
                <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${moodStyle ? moodStyle.color.split(' ')[0] : 'bg-slate-200'}`}></div>
                <div className="flex justify-between items-start mb-3 pl-2">
                  <div className="flex items-center gap-2">
                    <span className="text-3xl">{moodStyle ? moodStyle.emoji : '😐'}</span>
                    <div>
                      <h3 className="font-bold text-lg text-slate-800 dark:text-white leading-tight">{entry.analysis?.title || "Untitled"}</h3>
                      <span className="text-xs text-slate-400 dark:text-slate-500">{new Date(entry.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <button onClick={(e) => toggleFavorite(entry.id, e)} className={`p-1.5 rounded-full ${entry.isFavorite ? 'text-amber-400' : 'text-slate-300'}`}>
                    <Star size={18} fill={entry.isFavorite ? "currentColor" : "none"} />
                  </button>
                </div>
                <p className="text-slate-600 dark:text-slate-300 text-sm line-clamp-3 pl-2 mb-4">{entry.analysis?.refinedContent || entry.rawContent}</p>
                <div className="flex gap-2 pl-2">
                   <span className="text-xs font-bold px-2 py-1 rounded bg-slate-100 dark:bg-slate-700">{entry.analysis?.mood || 'Neutral'}</span>
                   {entry.analysis?.tags?.slice(0,3).map(t => <span key={t} className="text-xs px-2 py-1 rounded bg-slate-50 dark:bg-slate-900">#{t}</span>)}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  const renderCreate = () => (
    <div className="w-full max-w-2xl mx-auto pb-20 animate-in fade-in slide-in-from-bottom-8 duration-500">
      <div className="flex justify-between items-center mb-4">
        <button 
          onClick={() => {
            if (confirm("Discard this entry?")) {
              setView(ViewState.LIST);
              localStorage.removeItem(DRAFT_KEY);
            }
          }} 
          className="flex items-center text-slate-500 hover:text-slate-800 dark:text-slate-400 transition-colors"
        >
          <ChevronLeft size={20} className="mr-1" /> Back
        </button>
        {lastAutoSaved && <span className="text-xs text-slate-400 flex items-center gap-1"><Cloud size={12}/> Saved {lastAutoSaved.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>}
      </div>

      {creationStep === 'MOOD' && !isProMode ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 shadow-xl text-center border border-slate-100 dark:border-slate-700">
           <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">How are you feeling?</h2>
           <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-8">
             {moodOptions.map((option) => (
               <button key={option.label} onClick={() => handleMoodSelection(option.label)} className={`flex flex-col items-center justify-center p-6 rounded-2xl border ${option.color} bg-opacity-50 hover:scale-105 transition-transform`}>
                 <span className="text-5xl mb-3">{option.emoji}</span>
                 <span className="font-semibold">{option.label}</span>
               </button>
             ))}
           </div>
           <button onClick={() => setCreationStep('RECORD')} className="mt-8 text-slate-400 hover:text-indigo-600 text-sm">Skip for now</button>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl overflow-hidden border border-slate-100 dark:border-slate-700">
          <div className="p-6 bg-slate-50 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
             <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
               {editingEntryId ? <><Edit size={20}/> Edit Entry</> : <><Mic size={20}/> New Entry</>}
             </h2>
             <div className="relative group">
                <button className="flex items-center space-x-2 px-3 py-1.5 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-600 text-sm font-medium">
                  <span>{selectedMood ? getMoodStyle(selectedMood)?.emoji : '😶'}</span>
                  <ChevronDown size={14} />
                </button>
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-2 hidden group-hover:block z-50">
                   {moodOptions.map(m => (
                     <button key={m.label} onClick={() => setSelectedMood(m.label)} className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-slate-50 dark:hover:bg-slate-700">
                       <span>{m.emoji}</span> {m.label}
                     </button>
                   ))}
                </div>
             </div>
          </div>

          <div className="p-6 space-y-6">
            <input type="text" value={entryTitle} onChange={(e) => setEntryTitle(e.target.value)} placeholder="Title (Optional)" className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none" />
            <VoiceRecorder onTranscriptUpdate={setCurrentText} initialText={currentText} mediaFiles={mediaFiles} onMediaUpload={handleFileUpload} onRemoveMedia={handleRemoveMedia} />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               <div className="relative">
                  <input type="text" value={locationTag} onChange={(e) => setLocationTag(e.target.value)} placeholder="Location" className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none" />
                  <MapPin size={16} className="absolute left-3 top-3 text-slate-400" />
                  <button onClick={handleLocationDetection} disabled={isLocating} className="absolute right-2 top-2 p-1 text-indigo-600">{isLocating ? <Loader2 size={16} className="animate-spin"/> : <Target size={16}/>}</button>
               </div>
               <div className="relative">
                  <input type="text" value={peopleTags} onChange={(e) => setPeopleTags(e.target.value)} placeholder="People" className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none" />
                  <Users size={16} className="absolute left-3 top-3 text-slate-400" />
               </div>
            </div>

            <div className="relative" ref={suggestionsRef}>
               <div className="flex justify-between items-center mb-2">
                 <label className="text-xs font-semibold text-slate-500 uppercase">Tags</label>
                 <button onClick={handleSuggestTags} disabled={isSuggestingTags || !currentText} className="text-xs flex items-center gap-1 text-indigo-600">{isSuggestingTags ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} Suggest</button>
               </div>
               <input ref={manualTagInputRef} type="text" value={manualTagsString} onFocus={() => setShowTagSuggestions(true)} onChange={(e) => setManualTagsString(e.target.value)} placeholder="Tags..." className="w-full pl-3 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none" />
               {showTagSuggestions && (
                 <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-800 rounded-xl shadow-xl z-50 border border-slate-200 dark:border-slate-700 p-2">
                    {aiSuggestedTags.length > 0 && <div className="mb-2"><p className="text-xs font-semibold text-indigo-500 mb-1">Suggested</p><div className="flex flex-wrap gap-1">{aiSuggestedTags.map(tag => <button key={tag} onClick={() => handleAddSuggestedTag(tag)} className="text-xs bg-indigo-50 text-indigo-600 px-2 py-1 rounded">+ {tag}</button>)}</div></div>}
                    <p className="text-xs font-semibold text-slate-400 mb-1">History</p>
                    {allTags.slice(0, 5).map(tag => <button key={tag} onClick={() => setManualTagsString(prev => prev ? prev + ', ' + tag : tag)} className="block w-full text-left text-sm px-2 py-1 hover:bg-slate-50">#{tag}</button>)}
                 </div>
               )}
            </div>

            <button onClick={handleSaveEntry} disabled={isProcessing || !currentText} className={`w-full py-4 rounded-xl text-lg font-bold flex items-center justify-center gap-2 shadow-lg transition-all ${isProcessing || !currentText ? 'bg-slate-300' : 'bg-indigo-600 text-white'}`}>
              {isProcessing ? <><Loader2 className="animate-spin" /> Saving...</> : <><CheckCircle2 /> Save Entry</>}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const renderViewEntry = () => {
    if (!selectedEntry) return null;
    const moodStyle = getMoodStyle(selectedEntry.analysis?.mood);
    return (
      <div className="w-full max-w-3xl mx-auto pb-20 animate-in slide-in-from-right-8 duration-300">
         <div className="flex justify-between items-center mb-4">
           <button onClick={() => setView(isProMode ? ViewState.PRO_HOME : ViewState.LIST)} className="flex items-center text-slate-500 hover:text-slate-800 dark:text-slate-400 transition-colors">
             <ChevronLeft size={20} className="mr-1" /> Back
           </button>
           <button onClick={() => handleGenerateQr(selectedEntry)} className="flex items-center gap-1 text-indigo-600 text-sm font-medium hover:bg-indigo-50 px-2 py-1 rounded-md transition-colors"><QrCode size={16}/> QR Code</button>
         </div>

         <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl overflow-hidden border border-slate-200 dark:border-slate-700">
             <div className={`p-8 ${moodStyle ? moodStyle.color.replace('text-', 'bg-').replace('100', '50') : 'bg-slate-50'} dark:bg-opacity-10 border-b border-slate-100 dark:border-slate-700`}>
                <div className="flex justify-between items-start mb-4">
                  <div className={`text-6xl p-4 bg-white dark:bg-slate-800 rounded-2xl shadow-sm ${moodStyle ? 'text-opacity-100' : 'grayscale'}`}>{moodStyle ? moodStyle.emoji : '😐'}</div>
                  <div className="flex gap-2">
                     <button onClick={() => handleArchiveEntry(selectedEntry.id)} className="p-2 bg-white dark:bg-slate-800 rounded-full text-slate-500 hover:text-indigo-600 shadow-sm"><Archive size={18}/></button>
                     <button onClick={() => handleEditEntry(selectedEntry)} className="p-2 bg-white dark:bg-slate-800 rounded-full text-slate-500 hover:text-indigo-600 shadow-sm"><Edit size={18}/></button>
                     <button onClick={() => handleDeleteEntry(selectedEntry.id)} className="p-2 bg-white dark:bg-slate-800 rounded-full text-slate-500 hover:text-red-600 shadow-sm"><Trash2 size={18}/></button>
                  </div>
                </div>
                <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white mb-2">{selectedEntry.analysis?.title || "Untitled Entry"}</h1>
                <div className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
                   <span className="flex items-center gap-1"><CalendarIcon size={14}/> {new Date(selectedEntry.createdAt).toLocaleDateString()}</span>
                   <span className="flex items-center gap-1"><Clock size={14}/> {new Date(selectedEntry.createdAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
                </div>
             </div>

             <div className="p-8 space-y-8">
                <div className="prose dark:prose-invert max-w-none"><p className="text-lg leading-relaxed text-slate-700 dark:text-slate-300">{selectedEntry.analysis?.refinedContent || selectedEntry.rawContent}</p></div>
                {selectedEntry.media && selectedEntry.media.length > 0 && (
                   <div className="grid grid-cols-2 md:grid-cols-3 gap-4">{selectedEntry.media.map(m => (
                       <div key={m.id} className="relative rounded-xl overflow-hidden shadow-sm aspect-video bg-black">
                         {m.type === 'video' ? <video src={m.url} controls className="w-full h-full object-cover" /> : <img src={m.url} alt="attachment" className="w-full h-full object-cover" />}
                       </div>
                   ))}</div>
                )}
                <div className="border-t border-slate-100 dark:border-slate-700 pt-6">
                   <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-3">Reactions</h3>
                   <div className="flex gap-2">{REACTION_OPTIONS.map(r => (
                      <button key={r.id} onClick={() => handleReaction(selectedEntry.id, r.emoji)} className={`px-3 py-1.5 rounded-full border text-sm transition-all ${selectedEntry.reaction === r.emoji ? 'bg-indigo-100 border-indigo-300 text-indigo-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}>{r.emoji} {r.label}</button>
                   ))}</div>
                </div>
             </div>
          </div>
      </div>
    );
  };

  const renderStats = () => (
    <div className="w-full max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500 pb-20">
      <div className="flex items-center mb-4"><button onClick={() => setView(ViewState.LIST)} className="flex items-center text-slate-500 hover:text-slate-800"><ChevronLeft size={20} className="mr-1"/> Back to Journal</button></div>
      <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Analytics</h2>
      <div className="flex space-x-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
        <button onClick={() => setStatsTab('mood')} className={`px-4 py-2 rounded-lg text-sm font-medium ${statsTab === 'mood' ? 'bg-white shadow text-indigo-600' : 'text-slate-500'}`}>Mood Flow</button>
        <button onClick={() => setStatsTab('topics')} className={`px-4 py-2 rounded-lg text-sm font-medium ${statsTab === 'topics' ? 'bg-white shadow text-indigo-600' : 'text-slate-500'}`}>Topics</button>
      </div>
      {statsTab === 'mood' ? (
        <div className="space-y-6"><StatsChart data={statsData} isDark={isDarkMode} /><div className="bg-white p-6 rounded-2xl border shadow-sm"><p className="text-3xl font-bold">{currentStreak} <span className="text-base font-normal text-slate-500">Day Streak</span></p></div></div>
      ) : (
        <div className="bg-white p-6 rounded-2xl border shadow-sm"><h3 className="font-bold mb-4">Top Themes</h3><div className="flex flex-wrap gap-2">{allTags.map(tag => <span key={tag} className="px-3 py-2 bg-slate-50 rounded-lg text-sm">#{tag}</span>)}</div></div>
      )}
    </div>
  );

  const renderCalendar = () => (
    <div className="w-full max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500 pb-20">
       <div className="flex items-center mb-4"><button onClick={() => setView(ViewState.LIST)} className="flex items-center text-slate-500 hover:text-slate-800"><ChevronLeft size={20} className="mr-1"/> Back to Journal</button></div>
       <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Mood Calendar</h2>
       <MoodCalendar entries={entries.filter(e => !e.isHidden && !e.isArchived)} onDateClick={() => {}} onAddEntry={(date) => startNewEntry(date)} moodOptions={moodOptions} />
    </div>
  );

  const renderGoals = () => (
    <div className="w-full max-w-3xl mx-auto space-y-6 pb-20">
      <div className="flex items-center mb-4"><button onClick={() => setView(ViewState.LIST)} className="flex items-center text-slate-500 hover:text-slate-800"><ChevronLeft size={20} className="mr-1"/> Back to Journal</button></div>
      <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Goals</h2>
      <div className="flex flex-col sm:flex-row gap-3 items-end bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
        <div className="flex-1 w-full"><label className="text-xs text-slate-500 mb-1 block">Goal Description</label><input type="text" value={newGoalText} onChange={(e) => setNewGoalText(e.target.value)} placeholder="Add a new goal..." className="w-full px-4 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none" /></div>
        <div className="w-full sm:w-24"><label className="text-xs text-slate-500 mb-1 block">Target Days</label><input type="number" min="1" value={newGoalTarget} onChange={(e) => setNewGoalTarget(parseInt(e.target.value) || 1)} className="w-full px-4 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none text-center" /></div>
        <div className="w-full sm:w-40"><label className="text-xs text-slate-500 mb-1 block">Reminder (Optional)</label><input type="datetime-local" value={goalReminderDate} onChange={(e) => setGoalReminderDate(e.target.value)} className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none text-xs" /></div>
        <button onClick={handleAddGoal} className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg font-medium w-full sm:w-auto h-[42px]">Add</button>
      </div>
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700">
        {goals.map(goal => (
           <div key={goal.id} className="p-4"><div className="flex justify-between items-center mb-2"><div className="flex items-center gap-3"><CheckCircle2 className={goal.completed ? "text-green-500" : "text-slate-300"} size={20}/><span className={goal.completed ? "line-through text-slate-400" : ""}>{goal.text}</span></div><div className="flex items-center gap-2">{!goal.completed && <button onClick={() => incrementGoalProgress(goal.id)} className="text-xs bg-indigo-50 text-indigo-600 px-2 py-1 rounded">+ Hit</button>}<button onClick={() => deleteGoal(goal.id)} className="text-slate-400 hover:text-red-500"><Trash2 size={16}/></button></div></div><div className="w-full bg-slate-100 rounded-full h-2"><div className="bg-indigo-600 h-2 rounded-full" style={{width:`${Math.min(100, (goal.progress/goal.target)*100)}%`}}></div></div><div className="text-right text-xs text-slate-400 mt-1">{goal.progress}/{goal.target} {goal.reminderTime && <span className="ml-2 flex inline-flex items-center gap-1 text-orange-400"><Bell size={10}/> {new Date(goal.reminderTime).toLocaleDateString()}</span>}</div></div>
        ))}
      </div>
    </div>
  );

  const renderArchive = () => (
    <div className="w-full max-w-3xl mx-auto space-y-6 pb-20">
       <div className="flex items-center mb-4"><button onClick={() => setView(ViewState.LIST)} className="flex items-center text-slate-500 hover:text-slate-800"><ChevronLeft size={20} className="mr-1"/> Back to Journal</button></div>
       <h2 className="text-2xl font-bold">Archived</h2>
       <div className="grid gap-4">{archivedEntries.map(e => (
          <div key={e.id} className="bg-white p-4 rounded-xl border opacity-75 hover:opacity-100 transition-opacity"><div className="flex justify-between"><h3 className="font-bold">{e.analysis?.title}</h3><button onClick={() => handleArchiveEntry(e.id)} className="text-sm text-indigo-600">Unarchive</button></div><p className="text-sm text-slate-500">{new Date(e.createdAt).toLocaleDateString()}</p></div>
       ))}</div>
    </div>
  );

  const renderSettings = () => (
    <div className="w-full max-w-2xl mx-auto space-y-6 pb-20 animate-in slide-in-from-bottom-4">
      <div className="flex items-center mb-4"><button onClick={() => setView(ViewState.LIST)} className="flex items-center text-slate-500 hover:text-slate-800"><ChevronLeft size={20} className="mr-1"/> Back to Journal</button></div>
      <h2 className="text-2xl font-bold">Settings</h2>
      
      {isProMode && (
         <div className="bg-indigo-50 dark:bg-indigo-900/20 p-4 rounded-xl border border-indigo-100 dark:border-indigo-800 flex justify-between items-center">
            <div><h3 className="font-bold text-indigo-900 dark:text-indigo-100">Professional Mode Active</h3><p className="text-sm text-indigo-600 dark:text-indigo-300">You are currently in your secure workspace.</p></div>
            <button onClick={switchToPersonalMode} className="bg-white dark:bg-indigo-900 text-indigo-600 px-4 py-2 rounded-lg text-sm font-medium shadow-sm border border-indigo-100 hover:bg-indigo-50">Switch to Personal</button>
         </div>
      )}

      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
         <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center"><h3 className="font-semibold">Profile</h3>{!isEditingProfile && <button onClick={startEditingProfile} className="text-sm text-indigo-600 font-medium">Edit Profile</button>}</div>
         <div className="p-4 space-y-4">
            <div className="flex items-center gap-4">
               <div className="relative w-16 h-16 rounded-full bg-slate-100 overflow-hidden">
                  {tempUserProfile?.avatar || userProfile.avatar ? <img src={tempUserProfile?.avatar || userProfile.avatar} alt="Avatar" className="w-full h-full object-cover"/> : <User className="w-8 h-8 m-4 text-slate-400"/>}
                  {isEditingProfile && <label className="absolute inset-0 bg-black/50 flex items-center justify-center cursor-pointer"><Camera size={16} className="text-white"/><input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload}/></label>}
               </div>
               <div className="flex-1">
                  <label className="text-xs text-slate-500">Name</label>
                  <input type="text" value={isEditingProfile ? tempUserProfile?.name : userProfile.name} onChange={(e) => setTempUserProfile(prev => prev ? ({...prev, name: e.target.value}) : null)} disabled={!isEditingProfile} className="w-full px-3 py-2 border rounded-lg bg-slate-50 disabled:bg-transparent disabled:border-transparent"/>
               </div>
            </div>
            {isEditingProfile && <div className="flex gap-2 justify-end"><button onClick={cancelEditingProfile} className="px-4 py-2 text-slate-500">Cancel</button><button onClick={saveProfile} className="px-4 py-2 bg-indigo-600 text-white rounded-lg">Save Changes</button></div>}
         </div>
      </div>
      
      {/* Theme Toggle Removed Here */}

      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
         <div className="flex justify-between items-center mb-2"><div><h3 className="font-medium">Auto Backup</h3><p className="text-xs text-slate-500">Simulate cloud sync</p></div><button onClick={() => setAutoBackupEnabled(!autoBackupEnabled)} className={`w-12 h-6 rounded-full p-1 transition-colors ${autoBackupEnabled ? 'bg-green-500' : 'bg-slate-300'}`}><div className={`w-4 h-4 bg-white rounded-full shadow-sm transform transition-transform ${autoBackupEnabled ? 'translate-x-6' : ''}`} /></button></div>
         {isSyncing && <div className="text-xs text-indigo-500 flex items-center gap-1"><RefreshCw size={12} className="animate-spin"/> Syncing...</div>}
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
         <div className="flex justify-between items-center"><div><h3 className="font-medium">Professional Mode</h3><p className="text-xs text-slate-500">Secure workspace for notes & meetings</p></div><button onClick={toggleProMode} className={`w-12 h-6 rounded-full p-1 transition-colors ${isProMode ? 'bg-indigo-600' : 'bg-slate-300'}`}><div className={`w-4 h-4 bg-white rounded-full shadow-sm transform transition-transform ${isProMode ? 'translate-x-6' : ''}`} /></button></div>
      </div>

      <button onClick={handleSignOut} className="w-full p-4 rounded-xl text-red-500 font-medium border border-red-100 hover:bg-red-50 flex items-center justify-center gap-2"><LogOut size={18}/> Sign Out</button>
      
      <div className="text-center pt-8">
         <button onClick={() => setView(ViewState.ADMIN_LOGIN)} className="text-xs text-slate-300 hover:text-slate-500">Admin Access</button>
      </div>
    </div>
  );

  const renderMobileSidebar = () => (
    <>
      {isMobileMenuOpen && <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 md:hidden" onClick={() => setIsMobileMenuOpen(false)} />}
      <div className={`fixed top-0 left-0 bottom-0 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-50 transform transition-transform duration-300 ease-in-out md:hidden flex flex-col ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
           <div className="flex items-center gap-2">
             {userProfile.avatar ? <img src={userProfile.avatar} className="w-8 h-8 rounded-full object-cover" /> : <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600"><User size={16}/></div>}
             <span className="font-bold text-sm text-slate-800 dark:text-white truncate max-w-[120px]">{userProfile.name}</span>
           </div>
           <button onClick={() => setIsMobileMenuOpen(false)} className="text-slate-400"><X size={20}/></button>
        </div>
        <nav className="flex-1 p-4 space-y-1">
           {isProMode ? (
             <>
               <button onClick={() => { setView(ViewState.PRO_HOME); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium hover:bg-slate-50 text-slate-600"><Briefcase size={18}/> Notes</button>
               <button onClick={() => { setView(ViewState.PRO_MEETINGS); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium hover:bg-slate-50 text-slate-600"><CalendarIcon size={18}/> Meetings</button>
               <button onClick={() => { setView(ViewState.SETTINGS); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium hover:bg-slate-50 text-slate-600"><Settings size={18}/> Settings</button>
               <div className="pt-4 border-t border-slate-100 mt-4">
                 <button onClick={switchToPersonalMode} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-indigo-600 hover:bg-indigo-50"><LogOut size={18}/> Switch to Personal</button>
               </div>
             </>
           ) : (
             <>
               <button onClick={() => { setView(ViewState.LIST); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium hover:bg-slate-50 text-slate-600"><Book size={18}/> Journal</button>
               <button onClick={() => { setView(ViewState.CALENDAR); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium hover:bg-slate-50 text-slate-600"><CalendarIcon size={18}/> Calendar</button>
               <button onClick={() => { setView(ViewState.STATS); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium hover:bg-slate-50 text-slate-600"><BarChart3 size={18}/> Analytics</button>
               <button onClick={() => { setView(ViewState.GOALS); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium hover:bg-slate-50 text-slate-600"><Target size={18}/> Goals</button>
               <button onClick={() => { setView(ViewState.ARCHIVE); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium hover:bg-slate-50 text-slate-600"><Archive size={18}/> Archive</button>
               <button onClick={() => { setView(ViewState.SETTINGS); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium hover:bg-slate-50 text-slate-600"><Settings size={18}/> Settings</button>
               <div className="pt-4 border-t border-slate-100 mt-4">
                 <button onClick={handleSignOut} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50"><LogOut size={18}/> Sign Out</button>
               </div>
             </>
           )}
        </nav>
      </div>
    </>
  );

  return (
    <div className={`min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300 font-sans ${isDarkMode ? 'dark' : ''}`}>
      {view === ViewState.ADMIN_LOGIN ? (
        renderAdminLogin()
      ) : view === ViewState.ADMIN_DASHBOARD && isAdminAuthenticated ? (
        renderAdminDashboard()
      ) : view === ViewState.LANDING && !isProAuthenticated ? (
        renderLanding()
      ) : isProMode && !isProAuthenticated ? (
        renderProAuth()
      ) : (
        <div className="flex">
          {/* Desktop Sidebar */}
          <aside className="hidden md:flex w-64 h-screen sticky top-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex-col p-4 z-30">
             <div className="flex items-center gap-3 px-4 mb-6 pt-2">
               {userProfile.avatar ? <img src={userProfile.avatar} className="w-10 h-10 rounded-full object-cover shadow-sm" /> : <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600"><User size={20}/></div>}
               <div className="overflow-hidden"><p className="font-bold text-slate-800 dark:text-white text-sm truncate">{userProfile.name}</p><p className="text-xs text-slate-500 truncate">{isProMode ? 'Pro Workspace' : 'Personal Journal'}</p></div>
             </div>
             
             {isProMode ? (
               <nav className="flex-1 space-y-1">
                 <button onClick={() => setView(ViewState.PRO_HOME)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${view === ViewState.PRO_HOME ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}><Briefcase size={18}/> Notes</button>
                 <button onClick={() => setView(ViewState.PRO_MEETINGS)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${view === ViewState.PRO_MEETINGS ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}><CalendarIcon size={18}/> Meetings</button>
                 <button onClick={() => setView(ViewState.SETTINGS)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${view === ViewState.SETTINGS ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}><Settings size={18}/> Settings</button>
                 <div className="mt-8 pt-4 border-t border-slate-100">
                    <button onClick={switchToPersonalMode} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-indigo-600 hover:bg-indigo-50"><LogOut size={18}/> Switch to Personal</button>
                    <button onClick={handleSignOut} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50"><LogOut size={18}/> Sign Out</button>
                 </div>
               </nav>
             ) : (
               <>
                 <button onClick={() => startNewEntry()} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-3 px-4 flex items-center justify-center gap-2 font-semibold shadow-md mb-6"><Plus size={18}/> New Entry</button>
                 <nav className="flex-1 space-y-1">
                    <button onClick={() => setView(ViewState.LIST)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${view === ViewState.LIST || view === ViewState.VIEW ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}><Book size={18}/> Journal</button>
                    <button onClick={() => setView(ViewState.CALENDAR)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${view === ViewState.CALENDAR ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}><CalendarIcon size={18}/> Calendar</button>
                    <button onClick={() => setView(ViewState.STATS)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${view === ViewState.STATS ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}><BarChart3 size={18}/> Analytics</button>
                    <button onClick={() => setView(ViewState.GOALS)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${view === ViewState.GOALS ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}><Target size={18}/> Goals</button>
                    <button onClick={() => setView(ViewState.ARCHIVE)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${view === ViewState.ARCHIVE ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}><Archive size={18}/> Archive</button>
                    <button onClick={() => setView(ViewState.SETTINGS)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${view === ViewState.SETTINGS ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}><Settings size={18}/> Settings</button>
                 </nav>
                 <div className="mt-auto pt-4 border-t border-slate-100">
                    <button onClick={handleSignOut} className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50"><LogOut size={18}/> Sign Out</button>
                 </div>
               </>
             )}
          </aside>

          {renderMobileSidebar()}

          <main className="flex-1 p-4 md:p-8 h-screen overflow-y-auto w-full relative">
             {view === ViewState.LIST && renderList()}
             {view === ViewState.CREATE && renderCreate()}
             {view === ViewState.VIEW && renderViewEntry()}
             {view === ViewState.STATS && renderStats()}
             {view === ViewState.CALENDAR && renderCalendar()}
             {view === ViewState.SETTINGS && renderSettings()}
             {view === ViewState.GOALS && renderGoals()}
             {view === ViewState.ARCHIVE && renderArchive()}
             {view === ViewState.PRO_HOME && renderProHome()}
             {view === ViewState.PRO_MEETINGS && renderProMeetings()}
          </main>

          {/* Mobile Bottom Nav (Personal Only) */}
          {!isProMode && (
            <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-6 py-3 flex justify-between items-center z-40">
              <button onClick={() => setView(ViewState.LIST)} className={`flex flex-col items-center gap-1 ${view === ViewState.LIST ? 'text-indigo-600' : 'text-slate-400'}`}><Book size={20} /><span className="text-[10px]">Journal</span></button>
              <button onClick={() => setView(ViewState.CALENDAR)} className={`flex flex-col items-center gap-1 ${view === ViewState.CALENDAR ? 'text-indigo-600' : 'text-slate-400'}`}><CalendarIcon size={20} /><span className="text-[10px]">Calendar</span></button>
              <button onClick={() => startNewEntry()} className="relative -top-6 bg-indigo-600 text-white p-4 rounded-full shadow-lg hover:scale-105"><Plus size={24} /></button>
              <button onClick={() => setView(ViewState.STATS)} className={`flex flex-col items-center gap-1 ${view === ViewState.STATS ? 'text-indigo-600' : 'text-slate-400'}`}><BarChart3 size={20} /><span className="text-[10px]">Stats</span></button>
              <button onClick={() => setIsMobileMenuOpen(true)} className={`flex flex-col items-center gap-1 ${isMobileMenuOpen ? 'text-indigo-600' : 'text-slate-400'}`}><Menu size={20} /><span className="text-[10px]">Menu</span></button>
            </nav>
          )}
          
          {/* QR Code Modal */}
          {isQrModalOpen && qrCodeUrl && (
             <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in" onClick={() => setIsQrModalOpen(false)}>
                <div className="bg-white p-6 rounded-2xl shadow-2xl flex flex-col items-center gap-4 max-w-sm w-full" onClick={e => e.stopPropagation()}>
                   <h3 className="font-bold text-lg">Entry QR Code</h3>
                   <img src={qrCodeUrl} alt="QR Code" className="w-48 h-48 border rounded-lg" />
                   <p className="text-sm text-center text-slate-500">Scan to view entry details</p>
                   <button onClick={() => setIsQrModalOpen(false)} className="w-full py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 font-medium">Close</button>
                </div>
             </div>
          )}
        </div>
      )}
    </div>
  );
};

export default App;