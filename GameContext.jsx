import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from './AuthContext';

const GameContext = createContext();

export const useGameInfo = () => useContext(GameContext);

const DEFAULT_STATS = {
  playerName: 'New Player',
  level: 1,
  xp: 0,
  requiredXp: 100,
  strength: 10,
  speed: 10,
  intelligence: 10,
  discipline: 10,
  streak: 0,
};

export const GameProvider = ({ children }) => {
  const { user } = useAuth();
  const [stats, setStats] = useState(DEFAULT_STATS);
  const [quests, setQuests] = useState([]);
  const [history, setHistory] = useState([]);
  const [sysMsg, setSysMsg] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  // Helper to load data from localStorage
  const loadGameData = useCallback(() => {
    if (!user) return;
    
    setLoading(true);
    try {
      const savedStats = localStorage.getItem(`systemStats_${user.id}`);
      if (savedStats) {
        setStats(JSON.parse(savedStats));
      } else {
        const initialStats = { ...DEFAULT_STATS, playerName: user.username };
        setStats(initialStats);
        localStorage.setItem(`systemStats_${user.id}`, JSON.stringify(initialStats));
      }

      const savedQuests = localStorage.getItem(`systemQuests_${user.id}`);
      if (savedQuests) {
        setQuests(JSON.parse(savedQuests));
      } else {
        setQuests([]);
      }

      const savedHistory = localStorage.getItem(`systemHistory_${user.id}`);
      if (savedHistory) {
        setHistory(JSON.parse(savedHistory));
      } else {
        setHistory([]);
      }
    } catch (err) {
      console.error('Failed to load game data:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadGameData();
  }, [loadGameData]);

  const addNotification = (message, type = 'info') => {
    const id = Date.now();
    setNotifications(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 4000);
  };

  const syncStats = useCallback((newStats) => {
    if (!user) return;
    localStorage.setItem(`systemStats_${user.id}`, JSON.stringify(newStats));
  }, [user]);

  const completeQuest = useCallback(async (id) => {
    if (!user) return;
    
    // Find quest in current state
    const quest = quests.find(q => q.id === id);
    if (!quest || quest.completed) return;

    // 1. Mark quest as completed locally
    const updatedQuests = quests.map(q => q.id === id ? { ...q, completed: true } : q);
    setQuests(updatedQuests);
    localStorage.setItem(`systemQuests_${user.id}`, JSON.stringify(updatedQuests));

    // 2. Atomically calculate and update stats
    setStats(prevStats => {
      let currentXp = prevStats.xp + quest.xpReward;
      let level = prevStats.level;
      let requiredXp = prevStats.requiredXp;
      
      while (currentXp >= requiredXp) {
        currentXp -= requiredXp;
        level += 1;
        requiredXp = Math.floor(requiredXp * 1.2);
        setSysMsg(`LEVEL UP! You are now level ${level}`);
        addNotification(`New Level Reached: ${level}`, 'success');
      }

      const statGrowth = {
        strength: prevStats.strength,
        speed: prevStats.speed,
        intelligence: prevStats.intelligence,
        discipline: prevStats.discipline + 1,
      };
      
      if (quest.stat && statGrowth[quest.stat] !== undefined) {
        statGrowth[quest.stat] += 2;
      }

      const newStats = {
        ...prevStats,
        level,
        xp: currentXp,
        requiredXp,
        ...statGrowth,
        streak: prevStats.streak + 1
      };

      syncStats(newStats);
      
      // Update history
      const today = new Date().toDateString();
      const currentHistory = JSON.parse(localStorage.getItem(`systemHistory_${user.id}`) || '[]');
      const newHistoryEntry = { date: today, stats_json: JSON.stringify(newStats) };
      const updatedHistory = [newHistoryEntry, ...currentHistory.slice(0, 49)]; // Keep last 50
      setHistory(updatedHistory);
      localStorage.setItem(`systemHistory_${user.id}`, JSON.stringify(updatedHistory));

      return newStats;
    });
  }, [user, quests, syncStats]);

  const addQuest = useCallback((questData) => {
    if (!user) return;
    
    const id = Date.now().toString();
    const newQuest = {
      ...questData,
      id,
      completed: false,
      date: new Date().toDateString(),
      questType: questData.questType || 'main'
    };

    const updatedQuests = [...quests, newQuest];
    setQuests(updatedQuests);
    localStorage.setItem(`systemQuests_${user.id}`, JSON.stringify(updatedQuests));
    return newQuest;
  }, [user, quests]);

  const addAndCompleteQuest = useCallback((questData) => {
    if (!user) return;

    const id = Date.now().toString();
    const newQuest = {
      ...questData,
      id,
      completed: true,
      date: new Date().toDateString(),
      questType: questData.questType || 'minor'
    };

    // 1. Update quests
    const updatedQuests = [...quests, newQuest];
    setQuests(updatedQuests);
    localStorage.setItem(`systemQuests_${user.id}`, JSON.stringify(updatedQuests));

    // 2. Update stats
    setStats(prevStats => {
      let currentXp = prevStats.xp + newQuest.xpReward;
      let level = prevStats.level;
      let requiredXp = prevStats.requiredXp;
      
      while (currentXp >= requiredXp) {
        currentXp -= requiredXp;
        level += 1;
        requiredXp = Math.floor(requiredXp * 1.2);
        setSysMsg(`LEVEL UP! You are now level ${level}`);
        addNotification(`MISSION_SUCCESS: Level ${level}`, 'success');
      }

      const statGrowth = {
        strength: prevStats.strength,
        speed: prevStats.speed,
        intelligence: prevStats.intelligence,
        discipline: prevStats.discipline + 1,
      };
      
      if (newQuest.stat && statGrowth[newQuest.stat] !== undefined) {
        statGrowth[newQuest.stat] += 2;
      }

      const newStats = {
        ...prevStats,
        level,
        xp: currentXp,
        requiredXp,
        ...statGrowth,
        streak: prevStats.streak + 1
      };

      syncStats(newStats);
      
      // Update history
      const today = new Date().toDateString();
      const currentHistory = JSON.parse(localStorage.getItem(`systemHistory_${user.id}`) || '[]');
      const newHistoryEntry = { date: today, stats_json: JSON.stringify(newStats) };
      const updatedHistory = [newHistoryEntry, ...currentHistory.slice(0, 49)];
      setHistory(updatedHistory);
      localStorage.setItem(`systemHistory_${user.id}`, JSON.stringify(updatedHistory));

      return newStats;
    });

    return newQuest;
  }, [user, quests, syncStats]);

  const deleteQuest = useCallback((id) => {
    if (!user) return;
    
    const updatedQuests = quests.filter(q => q.id !== id);
    setQuests(updatedQuests);
    localStorage.setItem(`systemQuests_${user.id}`, JSON.stringify(updatedQuests));
  }, [user, quests]);

  const getRank = useCallback((level) => {
    if (level < 10) return 'E-Rank';
    if (level < 20) return 'D-Rank';
    if (level < 30) return 'C-Rank';
    if (level < 40) return 'B-Rank';
    if (level < 50) return 'A-Rank';
    return 'S-Rank';
  }, []);

  const resetGame = useCallback(() => {
    if (!user) return;
    
    const initialStats = { ...DEFAULT_STATS, playerName: user.username };
    setStats(initialStats);
    setQuests([]);
    setHistory([]);
    
    localStorage.setItem(`systemStats_${user.id}`, JSON.stringify(initialStats));
    localStorage.setItem(`systemQuests_${user.id}`, JSON.stringify([]));
    localStorage.setItem(`systemHistory_${user.id}`, JSON.stringify([]));
    
    addNotification('System Reinitialized', 'error');
    window.location.reload(); 
  }, [user]);

  const value = useMemo(() => ({ 
    stats, quests, history, sysMsg, setSysMsg, 
    notifications, addNotification, getRank, 
    completeQuest, addQuest, addAndCompleteQuest, deleteQuest,
    resetGame, loading
  }), [stats, quests, history, sysMsg, notifications, getRank, completeQuest, addQuest, addAndCompleteQuest, deleteQuest, resetGame, loading]);

  return (
    <GameContext.Provider value={value}>
      {children}
    </GameContext.Provider>
  );
};
