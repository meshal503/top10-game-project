
import React, { useState, useEffect } from 'react';
import { Play, Plus, Minus, RotateCcw } from 'lucide-react';

type Question = { q: string; answers: string[] };

export default function Top10Game() {
  const [screen, setScreen] = useState<'setup' | 'game'>('setup');
  const [team1Name, setTeam1Name] = useState('الفريق الأول');
  const [team2Name, setTeam2Name] = useState('الفريق الثاني');
  const [team1Members, setTeam1Members] = useState<string[]>(['']);
  const [team2Members, setTeam2Members] = useState<string[]>(['']);
  const [totalRounds, setTotalRounds] = useState(5);
  const [currentRound, setCurrentRound] = useState(1);
  const [team1Score, setTeam1Score] = useState(0);
  const [team2Score, setTeam2Score] = useState(0);
  const [currentTeam, setCurrentTeam] = useState<1 | 2>(1);
  const [timer, setTimer] = useState(10);
  const [timerActive, setTimerActive] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [revealedAnswers, setRevealedAnswers] = useState<number[]>([]);
  const [isTieBreaker, setIsTieBreaker] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);

  // ---- Timer ----
  useEffect(() => {
    let interval: number | undefined;
    if (timerActive && timer > 0) {
      interval = window.setInterval(() => setTimer(t => t - 1), 1000);
    } else if (timer === 0) {
      setTimerActive(false);
    }
    return () => interval && clearInterval(interval);
  }, [timerActive, timer]);

  const API_BASE = 'http://localhost:4000/api';

  // ---- Team members management ----
  const addMember = (team: 1 | 2) => {
    if (team === 1) setTeam1Members(prev => [...prev, '']);
    else setTeam2Members(prev => [...prev, '']);
  };
  const removeMember = (team: 1 | 2, index: number) => {
    if (team === 1 && team1Members.length > 1) {
      setTeam1Members(prev => prev.filter((_, i) => i !== index));
    } else if (team === 2 && team2Members.length > 1) {
      setTeam2Members(prev => prev.filter((_, i) => i !== index));
    }
  };
  const updateMember = (team: 1 | 2, index: number, value: string) => {
    if (team === 1) {
      const copy = [...team1Members]; copy[index] = value; setTeam1Members(copy);
    } else {
      const copy = [...team2Members]; copy[index] = value; setTeam2Members(copy);
    }
  };

  // ---- Backend helpers ----
  async function createSession() {
    const resp = await fetch(`${API_BASE}/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ team1Name, team2Name, totalRounds })
    });
    if (!resp.ok) throw new Error('فشل إنشاء الجلسة');
    const data = await resp.json();
    return data.sessionId as string;
  }

  async function fetchNewQuestion(sid: string) {
    const resp = await fetch(`${API_BASE}/sessions/${sid}/new-question`, { method: 'POST' });
    if (!resp.ok) throw new Error('فشل جلب السؤال');
    const data = await resp.json();
    return data.question as Question;
  }

  async function postReveal(sid: string, team: 1 | 2, answerIndex: number) {
    const resp = await fetch(`${API_BASE}/sessions/${sid}/reveal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ team, answerIndex })
    });
    if (!resp.ok) throw new Error('فشل تحديث النقاط');
    return await resp.json();
  }

  async function postAdjustScore(sid: string, team: 1 | 2, amount: number) {
    const resp = await fetch(`${API_BASE}/sessions/${sid}/adjust-score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ team, amount })
    });
    if (!resp.ok) throw new Error('فشل تعديل النقاط');
    return await resp.json();
  }

  async function postNextRound(sid: string) {
    const resp = await fetch(`${API_BASE}/sessions/${sid}/next-round`, { method: 'POST' });
    if (!resp.ok) throw new Error('فشل الانتقال للجولة التالية');
    return await resp.json();
  }

  // ---- Game actions ----
  const startGame = async () => {
    try {
      const sid = await createSession();
      setSessionId(sid);
      setScreen('game');
      const q = await fetchNewQuestion(sid);
      setCurrentQuestion(q);
      setRevealedAnswers([]);
      setTimer(10);
      setTimerActive(false);
    } catch (e:any) {
      alert(e.message || 'خطأ غير متوقع');
    }
  };

  const loadNewQuestion = async () => {
    if (!sessionId) return;
    try {
      const q = await fetchNewQuestion(sessionId);
      setCurrentQuestion(q);
      setRevealedAnswers([]);
      setTimer(10);
      setTimerActive(false);
    } catch (e:any) {
      alert(e.message || 'خطأ غير متوقع');
    }
  };

  const revealAnswer = async (index: number) => {
    if (revealedAnswers.includes(index) || !sessionId) return;
    setRevealedAnswers(prev => [...prev, index]); // تفاؤلي
    try {
      const data = await postReveal(sessionId, currentTeam, index);
      setTeam1Score(data.team1Score);
      setTeam2Score(data.team2Score);
    } catch (e:any) {
      // تراجع لو فشل
      setRevealedAnswers(prev => prev.filter(i => i !== index));
      alert(e.message || 'فشل تحديث النقاط');
    }
  };

  const startTimerFunc = () => { setTimer(10); setTimerActive(true); };

  const nextRound = async () => {
    if (!sessionId) return;
    try {
      const data = await postNextRound(sessionId);
      if (data.done) {
        alert(`انتهت اللعبة! الفائز: ${data.winner}`);
      } else {
        setCurrentRound(data.currentRound);
        await loadNewQuestion();
      }
    } catch (e:any) {
      alert(e.message || 'خطأ في الانتقال للجولة');
    }
  };

  const resetGame = () => {
    setScreen('setup');
    setCurrentRound(1);
    setTeam1Score(0);
    setTeam2Score(0);
    setIsTieBreaker(false);
    setCurrentTeam(1);
    setSessionId(null);
    setRevealedAnswers([]);
    setCurrentQuestion(null);
  };

  const adjustScore = async (team: 1 | 2, amount: number) => {
    if (!sessionId) return;
    try {
      const data = await postAdjustScore(sessionId, team, amount);
      setTeam1Score(data.team1Score);
      setTeam2Score(data.team2Score);
    } catch (e:any) {
      alert(e.message || 'فشل تعديل النقاط');
    }
  };

  // ---- UI ----
  if (screen === 'setup') {
    return (
      <div className="min-h-screen p-8" style={{ backgroundColor: '#F5F5DC', color: '#FF4E04' }}>
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <div className="w-[154px] h-[46px] mx-auto">
              <svg className="w-full h-full" viewBox="0 0 154 46" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="154" height="46" rx="23" fill="#4C8EFE"/>
                <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" fill="#F5F5DC" fontSize="28" fontWeight="bold" letterSpacing="-2">توب10</text>
              </svg>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8 mb-8">
            <div className="p-6 rounded-lg" style={{ backgroundColor: 'rgba(255, 78, 4, 0.1)' }}>
              <input
                type="text"
                value={team1Name}
                onChange={(e) => setTeam1Name(e.target.value)}
                className="w-full p-3 mb-4 rounded text-center font-bold text-xl"
                style={{ backgroundColor: '#FFFFFF', color: '#FF4E04', border: '2px solid #FF4E04' }}
              />
              {team1Members.map((member, idx) => (
                <div key={idx} className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={member}
                    onChange={(e) => updateMember(1, idx, e.target.value)}
                    placeholder={'عضو ' + (idx + 1)}
                    className="flex-1 p-2 rounded"
                    style={{ backgroundColor: '#FFFFFF', color: '#FF4E04', border: '1px solid #FF4E04' }}
                  />
                  {team1Members.length > 1 && (
                    <button
                      onClick={() => removeMember(1, idx)}
                      className="px-3 py-2 rounded transition-all hover:scale-110 active:scale-95"
                      style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}
                    >
                      <Minus size={20} />
                    </button>
                  )}
                </div>
              ))}
              <button
                onClick={() => addMember(1)}
                className="w-full p-2 rounded mt-2 transition-all hover:scale-105 active:scale-95"
                style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}
              >
                <Plus size={20} className="inline" /> إضافة عضو
              </button>
            </div>

            <div className="p-6 rounded-lg" style={{ backgroundColor: 'rgba(255, 78, 4, 0.1)' }}>
              <input
                type="text"
                value={team2Name}
                onChange={(e) => setTeam2Name(e.target.value)}
                className="w-full p-3 mb-4 rounded text-center font-bold text-xl"
                style={{ backgroundColor: '#FFFFFF', color: '#FF4E04', border: '2px solid #FF4E04' }}
              />
              {team2Members.map((member, idx) => (
                <div key={idx} className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={member}
                    onChange={(e) => updateMember(2, idx, e.target.value)}
                    placeholder={'عضو ' + (idx + 1)}
                    className="flex-1 p-2 rounded"
                    style={{ backgroundColor: '#FFFFFF', color: '#FF4E04', border: '1px solid #FF4E04' }}
                  />
                  {team2Members.length > 1 && (
                    <button
                      onClick={() => removeMember(2, idx)}
                      className="px-3 py-2 rounded transition-all hover:scale-110 active:scale-95"
                      style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}
                    >
                      <Minus size={20} />
                    </button>
                  )}
                </div>
              ))}
              <button
                onClick={() => addMember(2)}
                className="w-full p-2 rounded mt-2 transition-all hover:scale-105 active:scale-95"
                style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}
              >
                <Plus size={20} className="inline" /> إضافة عضو
              </button>
            </div>
          </div>

          <div className="text-center mb-8">
            <label className="block text-2xl mb-2">عدد الجولات</label>
            <input
              type="number"
              min="1"
              max="50"
              value={totalRounds}
              onChange={(e) => setTotalRounds(parseInt(e.target.value) || 1)}
              className="w-32 p-3 rounded text-center text-2xl font-bold"
              style={{ backgroundColor: '#FFFFFF', color: '#FF4E04', border: '2px solid #FF4E04' }}
            />
          </div>

          <button
            onClick={startGame}
            className="w-full p-4 rounded text-2xl font-bold transition-all hover:scale-105 active:scale-95"
            style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}
          >
            <Play size={32} className="inline mr-2" /> ابدأ اللعبة
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4" style={{ backgroundColor: '#F5F5DC', color: '#FF4E04' }}>
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-6">
          <div className="w-[120px] h-[36px] mx-auto">
            <svg className="w-full h-full" viewBox="0 0 154 46" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="154" height="46" rx="23" fill="#4C8EFE"/>
              <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" fill="#F5F5DC" fontSize="28" fontWeight="bold" letterSpacing="-2">توب10</text>
            </svg>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="text-center p-4 rounded-lg" style={{ backgroundColor: currentTeam === 1 ? 'rgba(76, 142, 254, 0.3)' : 'rgba(255, 78, 4, 0.1)' }}>
            <h2 className="text-xl font-bold mb-2">{team1Name}</h2>
            <div className="text-5xl font-bold mb-2">{team1Score}</div>
            <div className="flex gap-2 justify-center">
              <button onClick={() => adjustScore(1, 1)} className="px-3 py-1 rounded transition-all hover:scale-110 active:scale-95" style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}>+</button>
              <button onClick={() => adjustScore(1, -1)} className="px-3 py-1 rounded transition-all hover:scale-110 active:scale-95" style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}>-</button>
            </div>
          </div>

          <div className="text-center p-4 rounded-lg" style={{ backgroundColor: 'rgba(255, 78, 4, 0.1)' }}>
            <div className="text-xl mb-2">
              {isTieBreaker ? 'جولة حاسمة' : 'الجولة ' + currentRound + ' / ' + totalRounds}
            </div>
            <div className="text-6xl font-bold mb-4" style={{ color: timerActive && timer <= 3 ? '#ff0000' : '#FF4E04' }}>
              {timer}
            </div>
            <button
              onClick={startTimerFunc}
              disabled={timerActive}
              className="px-6 py-2 rounded transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
              style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}
            >
              ابدأ الموقت
            </button>
          </div>

          <div className="text-center p-4 rounded-lg" style={{ backgroundColor: currentTeam === 2 ? 'rgba(76, 142, 254, 0.3)' : 'rgba(255, 78, 4, 0.1)' }}>
            <h2 className="text-xl font-bold mb-2">{team2Name}</h2>
            <div className="text-5xl font-bold mb-2">{team2Score}</div>
            <div className="flex gap-2 justify-center">
              <button onClick={() => adjustScore(2, 1)} className="px-3 py-1 rounded transition-all hover:scale-110 active:scale-95" style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}>+</button>
              <button onClick={() => adjustScore(2, -1)} className="px-3 py-1 rounded transition-all hover:scale-110 active:scale-95" style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}>-</button>
            </div>
          </div>
        </div>

        {currentQuestion && (
          <div className="mb-6">
            <div className="text-center text-3xl font-bold mb-6 p-4 rounded-lg" style={{ backgroundColor: 'rgba(255, 78, 4, 0.1)' }}>
              {currentQuestion.q}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {currentQuestion.answers.map((answer, idx) => (
                <button
                  key={idx}
                  onClick={() => revealAnswer(idx)}
                  className="p-4 rounded-lg text-xl font-bold transition-all hover:scale-105 active:scale-95"
                  style={{
                    backgroundColor: revealedAnswers.includes(idx) ? '#4C8EFE' : 'rgba(255, 78, 4, 0.2)',
                    color: revealedAnswers.includes(idx) ? '#F5F5DC' : '#FF4E04'
                  }}
                >
                  {revealedAnswers.includes(idx) ? (idx + 1) + '. ' + answer + ' (' + (idx + 1) + ' نقاط)' : (idx + 1)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-4 mb-4">
          <button
            onClick={loadNewQuestion}
            className="w-full p-3 rounded text-xl font-bold transition-all hover:scale-105 active:scale-95"
            style={{ backgroundColor: '#FF4E04', color: '#F5F5DC' }}
          >
            تغيير السؤال (سكيب)
          </button>
        </div>

        <div className="flex gap-4">
          <button
            onClick={() => setCurrentTeam(currentTeam === 1 ? 2 : 1)}
            className="flex-1 p-3 rounded text-xl font-bold transition-all hover:scale-105 active:scale-95"
            style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}
          >
            تبديل الفريق ({currentTeam === 1 ? team2Name : team1Name})
          </button>
          <button
            onClick={nextRound}
            className="flex-1 p-3 rounded text-xl font-bold transition-all hover:scale-105 active:scale-95"
            style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}
          >
            الجولة التالية
          </button>
          <button
            onClick={resetGame}
            className="p-3 rounded transition-all hover:scale-105 active:scale-95"
            style={{ backgroundColor: '#4C8EFE', color: '#F5F5DC' }}
          >
            <RotateCcw size={24} />
          </button>
        </div>
      </div>
    </div>
  );
}
