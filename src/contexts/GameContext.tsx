import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from '@/hooks/use-toast';
import {
  getDefaultChallenges,
  getDefaultBadges,
  awardPoints,
  awardBadge,
  updateStreak,
  saveQuizResult,
  saveCompletedChallenge,
  getLeaderboard as getFirebaseLeaderboard,
  Challenge,
  Badge,
  UserProfile
} from '@/lib/firebaseServices';

interface GameContextType {
  challenges: Challenge[];
  leaderboard: UserProfile[];
  awardPointsToUser: (points: number, reason: string) => Promise<void>;
  completeChallenge: (challengeId: string) => Promise<void>;
  completeQuiz: (score: number, maxScore: number, category?: string) => Promise<void>;
  refreshChallenges: () => void;
  refreshLeaderboard: () => Promise<void>;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, userProfile, isAuthenticated, refreshUserProfile } = useAuth();
  const { toast } = useToast();
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [leaderboard, setLeaderboard] = useState<UserProfile[]>([]);

  // Load challenges and leaderboard when authenticated
  useEffect(() => {
    const loadData = async () => {
      if (isAuthenticated && user) {
        // Load challenges
        setChallenges(getDefaultChallenges());
        
        // Load leaderboard
        try {
          const leaderboardData = await getFirebaseLeaderboard(10);
          setLeaderboard(leaderboardData);
        } catch (error) {
          console.error('Error loading leaderboard:', error);
          setLeaderboard([]);
        }
      }
    };

    loadData();
  }, [isAuthenticated, user]);

  const refreshLeaderboard = async () => {
    try {
      const leaderboardData = await getFirebaseLeaderboard(10);
      setLeaderboard(leaderboardData);
    } catch (error) {
      console.error('Error refreshing leaderboard:', error);
    }
  };

  const awardPointsToUser = async (points: number, reason: string) => {
    if (!user) return;
    
    try {
      // Award points and check for level up
      const result = await awardPoints(user.id, points);
      
      // Update streak
      const newStreak = await updateStreak(user.id);
      
      // Check for badge eligibility
      const badges = getDefaultBadges();
      const currentProfile = userProfile;
      
      if (currentProfile) {
        // Check for first quiz badge
        if (reason.includes('Quiz') && currentProfile.badges.length === 0) {
          const firstQuizBadge = badges.find(b => b.id === 'first-quiz');
          if (firstQuizBadge) {
            await awardBadge(user.id, { ...firstQuizBadge, earnedAt: new Date().toISOString() });
          }
        }
        
        // Check for streak badges
        if (newStreak >= 7 && !currentProfile.badges.find(b => b.id === 'streak-7')) {
          const streakBadge = badges.find(b => b.id === 'streak-7');
          if (streakBadge) {
            await awardBadge(user.id, { ...streakBadge, earnedAt: new Date().toISOString() });
          }
        }
        
        // Check for level badges
        if (result.newLevel >= 5 && !currentProfile.badges.find(b => b.id === 'level-5')) {
          const levelBadge = badges.find(b => b.id === 'level-5');
          if (levelBadge) {
            await awardBadge(user.id, { ...levelBadge, earnedAt: new Date().toISOString() });
          }
        }
      }
      
      // Refresh user profile to get updated data
      await refreshUserProfile();
      
      // Refresh leaderboard
      await refreshLeaderboard();

      toast({
        title: `+${points} Points! 🎉`,
        description: reason,
      });

      if (result.leveledUp) {
        toast({
          title: `Level Up! 🚀`,
          description: `You reached level ${result.newLevel}!`,
        });
      }
    } catch (error) {
      console.error('Error awarding points:', error);
      toast({
        title: 'Error',
        description: 'Failed to award points. Please try again.',
        variant: 'destructive'
      });
    }
  };

  const completeChallenge = async (challengeId: string) => {
    if (!user) return;
    
    const challenge = challenges.find(c => c.id === challengeId);
    if (!challenge) return;

    try {
      // Save completed challenge to Firebase
      await saveCompletedChallenge({
        userId: user.id,
        challengeId: challenge.id,
        points: challenge.points
      });
      
      // Award points
      await awardPointsToUser(challenge.points, `Completed: ${challenge.title}`);
    } catch (error) {
      console.error('Error completing challenge:', error);
      toast({
        title: 'Error',
        description: 'Failed to complete challenge. Please try again.',
        variant: 'destructive'
      });
    }
  };

  const completeQuiz = async (score: number, maxScore: number, category?: string) => {
    if (!user) return;
    
    const percentage = (score / maxScore) * 100;
    const basePoints = score * 20;
    const bonusPoints = percentage >= 90 ? 50 : percentage >= 70 ? 25 : 0;
    const totalPoints = basePoints + bonusPoints;

    try {
      // Save quiz result to Firebase
      await saveQuizResult({
        userId: user.id,
        category: category || 'general',
        score,
        maxScore,
        percentage,
        points: totalPoints
      });
      
      // Check for perfect score badge
      if (percentage === 100 && userProfile && !userProfile.badges.find(b => b.id === 'perfect-score')) {
        const badges = getDefaultBadges();
        const perfectBadge = badges.find(b => b.id === 'perfect-score');
        if (perfectBadge) {
          await awardBadge(user.id, { ...perfectBadge, earnedAt: new Date().toISOString() });
          toast({
            title: `Badge Earned! ${perfectBadge.icon}`,
            description: `${perfectBadge.name}: ${perfectBadge.description}`,
          });
        }
      }
      
      // Award points
      await awardPointsToUser(totalPoints, `Quiz completed with ${percentage.toFixed(0)}% score`);
    } catch (error) {
      console.error('Error completing quiz:', error);
      toast({
        title: 'Error',
        description: 'Failed to save quiz results. Please try again.',
        variant: 'destructive'
      });
    }
  };

  const refreshChallenges = () => {
    setChallenges(getDefaultChallenges());
  };

  return (
    <GameContext.Provider
      value={{
        challenges,
        leaderboard,
        awardPointsToUser,
        completeChallenge,
        completeQuiz,
        refreshChallenges,
        refreshLeaderboard
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => {
  const context = useContext(GameContext);
  if (context === undefined) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};