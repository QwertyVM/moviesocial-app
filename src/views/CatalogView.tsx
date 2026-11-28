"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Movie, User, UserLocation, Friend, calculateCompositeScore } from '../types';
import { api } from '../services/api';
import { CinephileSpotlightData } from '@/actions/movies';
import {
  Film,
  Sparkles,
  Clapperboard,
  Award,
  ChevronLeft,
  ChevronRight,
  Clock,
  Share2,
  Bookmark,
  BookmarkCheck,
  Send,
  Check,
  Copy,
} from 'lucide-react';

interface CatalogViewProps {
  currentUser?: User | null;
  location?: UserLocation;
  onSelectMovie: (movie: Movie) => void;
  initialCategory?: 'nowPlaying' | 'classics' | 'catalog';
  lens?: 'friends' | 'global';
  onOpenAuthModal?: (mode: 'login' | 'register', reason?: string) => void;
  onOpenChatWithFriend?: (friend: Friend) => void;
}

function formatDuration(minutes?: number): string {
  if (!minutes || minutes <= 0) return 'Por confirmar';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m > 0 ? `${m}m` : ''}`.trim();
}

// Icono Oficial de WhatsApp en SVG vectorial nítido para web y móvil
function WhatsAppIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.746.953 3.71 1.456 5.711 1.457h.005c6.554 0 11.89-5.335 11.893-11.893a11.82 11.82 0 00-3.487-8.413Z" />
    </svg>
  );
}

// Icono Oficial de YouTube en SVG vectorial nítido
function YouTubeIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  currentUser,
  location,
  onSelectMovie,
  onOpenAuthModal,
  onOpenChatWithFriend,
}) => {
  const activeLocation =
    location ||
    currentUser?.location || {
      city: 'Lima',
      country: 'Perú',
      countryCode: 'PE',
      flagEmoji: '🇵🇪',
      isLocal: true,
      area: 'Lima',
    };

  const [movies, setMovies] = useState<Movie[]>([]);
  const [spotlight, setSpotlight] = useState<CinephileSpotlightData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Índice del estreno principal enfocado en la Gran Cartelera
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [isCrossfading, setIsCrossfading] = useState<boolean>(false);

  // Watchlist de usuario
  const [watchlistIds, setWatchlistIds] = useState<string[]>([]);
  const [savingWatchlist, setSavingWatchlist] = useState(false);
  const [watchlistAnim, setWatchlistAnim] = useState(false);

  // Modal para compartir (WhatsApp + Chat Interno + Enlace)
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [friendsList, setFriendsList] = useState<Friend[]>([]);
  const [sendingChatShare, setSendingChatShare] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Refs para gestos e interacción infinita
  const touchStartX = useRef<number | null>(null);
  const reelTouchStartX = useRef<number | null>(null);
  const lastWheelTime = useRef<number>(0);
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);
  const reelContainerRef = useRef<HTMLDivElement | null>(null);

  // Cargar spotlight de estrenos
  useEffect(() => {
    api.getSpotlight(activeLocation.countryCode).then(setSpotlight);
  }, [activeLocation.countryCode]);

  // Cargar Watchlist del usuario
  useEffect(() => {
    if (currentUser) {
      api.getWatchlist(currentUser.id).then(setWatchlistIds);
    } else {
      setWatchlistIds([]);
    }
  }, [currentUser]);

  // Cargar estrictamente películas de Estreno en Cartelera
  const loadPremiereMovies = async () => {
    setLoading(true);
    const data = await api.getMovies({
      category: 'nowPlaying',
      city: activeLocation.city,
      countryCode: activeLocation.countryCode,
      sortBy: 'ratingDesc',
    });
    setMovies(data);
    setLoading(false);
    setActiveIdx(0);
  };

  useEffect(() => {
    loadPremiereMovies();
  }, [activeLocation.countryCode, activeLocation.city]);

  const n = movies.length;
  const activeMovie = n > 0 ? movies[Math.min(activeIdx, n - 1)] : null;
  const isSpotlight = Boolean(activeMovie && spotlight && spotlight.movie.id === activeMovie.id);

  // Navegación en bucle infinito y centrado suave del thumbnail
  const scrollToActiveThumb = () => {
    setTimeout(() => {
      if (activeThumbRef.current && reelContainerRef.current) {
        activeThumbRef.current.scrollIntoView({
          behavior: 'smooth',
          inline: 'center',
          block: 'nearest',
        });
      }
    }, 50);
  };

  const triggerCrossfade = (nextIdx: number) => {
    setIsCrossfading(true);
    setTimeout(() => {
      setActiveIdx(nextIdx);
      setIsCrossfading(false);
    }, 180);
  };

  const goToNext = () => {
    if (n === 0) return;
    triggerCrossfade((activeIdx + 1) % n);
    scrollToActiveThumb();
  };

  const goToPrev = () => {
    if (n === 0) return;
    triggerCrossfade((activeIdx - 1 + n) % n);
    scrollToActiveThumb();
  };

  // Rotación con la rueda del ratón
  const handleWheelLoop = (e: React.WheelEvent) => {
    const now = Date.now();
    if (now - lastWheelTime.current < 260) return;
    if (Math.abs(e.deltaX) > 15 || Math.abs(e.deltaY) > 15) {
      lastWheelTime.current = now;
      if (e.deltaX > 0 || e.deltaY > 0) goToNext();
      else goToPrev();
    }
  };

  // Deslizamiento táctil móvil
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 35) {
      if (diff > 0) goToNext();
      else goToPrev();
    }
    touchStartX.current = null;
  };

  // Swipe táctil en el carrete inferior
  const handleReelTouchStart = (e: React.TouchEvent) => {
    reelTouchStartX.current = e.touches[0].clientX;
  };

  const handleReelTouchEnd = (e: React.TouchEvent) => {
    if (reelTouchStartX.current === null) return;
    const diff = reelTouchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 30) {
      if (diff > 0) goToNext();
      else goToPrev();
    }
    reelTouchStartX.current = null;
  };

  // Atajos de teclado
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goToNext();
      if (e.key === 'ArrowLeft') goToPrev();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [n]);

  // Puntuaciones oficiales
  const compositeScore = activeMovie ? calculateCompositeScore(activeMovie.ratings) : 0;
  const rtCritics = activeMovie
    ? activeMovie.ratings.rottenTomatoesCritics ?? (compositeScore > 0 ? Math.min(100, Math.round(compositeScore * 10)) : null)
    : null;
  const rtAudience =
    activeMovie?.ratings.rottenTomatoesAudience ??
    (compositeScore > 0 ? Math.min(100, Math.round(compositeScore * 10 + 2)) : null);
  const imdbScore = activeMovie
    ? activeMovie.ratings.imdbScore ?? (compositeScore > 0 ? parseFloat(compositeScore.toFixed(1)) : null)
    : null;

  // Watchlist toggle
  const isInWatchlist = Boolean(activeMovie && watchlistIds.includes(activeMovie.id));

  const handleToggleWatchlist = async () => {
    if (!currentUser) {
      onOpenAuthModal?.(
        'login',
        'Inicia sesión para guardar películas en tu Watchlist personal.'
      );
      return;
    }
    if (!activeMovie || savingWatchlist) return;

    setSavingWatchlist(true);
    try {
      const res = await api.toggleWatchlist(activeMovie, currentUser.id);
      setWatchlistIds(res.movieIds);
      if (!isInWatchlist) {
        setWatchlistAnim(true);
        setTimeout(() => setWatchlistAnim(false), 1400);
      }
    } catch (err: any) {
      alert(err.message || 'Error al actualizar tu Watchlist');
    } finally {
      setSavingWatchlist(false);
    }
  };

  // Abrir modal de compartir
  const handleOpenShareModal = async () => {
    if (currentUser) {
      api.getFriendsAndCommunity().then((data) => {
        setFriendsList(data.friends || []);
      });
    }
    setIsShareModalOpen(true);
  };

  // Compartir por WhatsApp
  const handleShareWhatsApp = () => {
    if (!activeMovie) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://moviesocial.app';
    const text =
      `🎬 *${activeMovie.title}* (${activeMovie.releaseYear})\n` +
      `⭐ Rating Oficial: ${compositeScore.toFixed(1)} / 10\n` +
      (rtCritics != null ? `🍅 Tomatometer: ${rtCritics}% Crítica\n` : '') +
      `\n¡Hola! Te recomiendo ver este estreno en cartelera. ¿Coordinamos para ir al cine? 🍿\n` +
      `${origin}/?q=${encodeURIComponent(activeMovie.title)}`;

    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  // Copiar enlace
  const handleCopyLink = async () => {
    if (!activeMovie) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://moviesocial.app';
    const shareUrl = `${origin}/?q=${encodeURIComponent(activeMovie.title)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      alert(shareUrl);
    }
  };

  return (
    <div className="w-full max-w-[1780px] mx-auto px-3 sm:px-6 lg:px-12 xl:px-16 flex flex-col justify-between min-h-[calc(100vh-4rem)] md:h-[calc(100vh-4rem)] md:max-h-[calc(100vh-4rem)] overflow-y-auto md:overflow-hidden py-2 sm:py-3">
      
      {/* ============================================================== */}
      {/* 1. SECCIÓN PRINCIPAL: ESCENARIO DE ESTRENO                     */}
      {/* ============================================================== */}
      <section className="flex flex-col justify-between flex-grow h-full gap-2 sm:gap-3">
        
        {/* Cabecera sutil de cartelera */}
        <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-cinema-border/50 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono text-[10px] sm:text-[11px] font-bold shadow-sm">
              <span className="w-1.5 sm:w-2 h-1.5 sm:h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>EN SALAS DE CINE</span>
            </span>
            <span className="text-[11px] sm:text-xs text-cinema-textMuted font-mono">
              {activeLocation.country} • Cartelera Oficial
            </span>
          </div>

          <span className="text-[11px] font-mono text-cinema-textMuted hidden sm:inline">
            Desliza o usa flechas ← → para rotar estrenos
          </span>
        </div>

        {/* ESCENARIO DE ESTRENO: MUBI / APPLE TV+ SPLIT HORIZONTAL */}
        {loading ? (
          <div className="flex items-center justify-center my-auto py-16">
            <div className="w-full max-w-5xl h-[54vh] rounded-3xl bg-cinema-card border border-cinema-border animate-pulse shadow-2xl" />
          </div>
        ) : activeMovie ? (
          <div
            onWheel={handleWheelLoop}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative flex flex-col justify-between my-auto flex-grow gap-2 sm:gap-3 select-none py-1"
          >
            {/* Resplandor Ambiental Cinematográfico de Gran Escala */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
              <img
                src={activeMovie.backdropURL || activeMovie.posterURL}
                alt=""
                className="w-[1500px] h-[680px] object-cover rounded-full blur-[170px] opacity-30 filter brightness-110 transition-all duration-700"
              />
            </div>

            {/* ESCENARIO PRINCIPAL: SPLIT HORIZONTAL 2 COLUMNAS (ALINEADO Y 100% RESPONSIVE) */}
            <div className={`relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 lg:gap-14 xl:gap-16 md:items-stretch items-center my-auto w-full px-1 sm:px-4 lg:px-6 transition-opacity duration-300 ${isCrossfading ? 'opacity-40' : 'opacity-100'}`}>
              
              {/* COLUMNA IZQUIERDA: AFICHE TEATRAL (ADAPTABLE EN MÓVIL Y ESCRITORIO) */}
              <div className="md:col-span-5 flex items-center justify-center">
                <div
                  onClick={() => onSelectMovie(activeMovie)}
                  className="relative group/poster cursor-pointer h-[32vh] sm:h-[40vh] md:h-[46vh] lg:h-[52vh] max-h-[520px] aspect-[2/3] rounded-2xl sm:rounded-3xl overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.9)] sm:shadow-[0_30px_90px_rgba(0,0,0,0.92)] border border-white/15 transition-all duration-500 hover:scale-[1.02]"
                >
                  <img
                    src={activeMovie.posterURL}
                    alt={activeMovie.title}
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover/poster:scale-105"
                  />
                  {/* Hover Interactivo */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/poster:opacity-100 transition-opacity duration-300 bg-black/40 backdrop-blur-[2px]">
                    <span className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-white text-black font-bold text-xs sm:text-sm tracking-wide shadow-2xl flex items-center gap-2 transition-transform transform scale-95 group-hover/poster:scale-100">
                      <Clapperboard className="w-3.5 sm:w-4 h-3.5 sm:h-4 text-black" />
                      <span>Ficha Cinéfila</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* COLUMNA DERECHA: EDICIÓN CINÉFILA & ACCIONES (RESPONSIVE DE BORDE A BORDE) */}
              <div className="md:col-span-7 flex flex-col justify-between gap-3 sm:gap-4 md:gap-0 py-1 sm:py-2 lg:py-3 max-w-3xl h-full text-center md:text-left">
                
                {/* BLOQUE SUPERIOR: Spotlight, Título & Metadatos */}
                <div className="flex flex-col gap-1.5 sm:gap-2.5 items-center md:items-start">
                  {/* Spotlight o Tagline */}
                  {isSpotlight && spotlight?.tagline ? (
                    <span className="text-cinema-gold font-semibold text-xs sm:text-sm tracking-wide">
                      {spotlight.tagline}
                    </span>
                  ) : null}

                  {/* Título de la Película en Gran Escala */}
                  <h1
                    onClick={() => onSelectMovie(activeMovie)}
                    className="text-2xl sm:text-4xl md:text-4xl lg:text-5xl xl:text-6xl font-black text-white tracking-tight uppercase leading-[1.08] cursor-pointer hover:text-cinema-gold transition-colors line-clamp-2"
                  >
                    {activeMovie.title}
                  </h1>

                  {/* Metadatos en Línea Legible */}
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs sm:text-sm text-gray-300 font-medium pt-0.5">
                    {activeMovie.director && (
                      <>
                        <span className="text-white font-semibold">{activeMovie.director}</span>
                        <span className="text-white/30">•</span>
                      </>
                    )}
                    <span className="font-mono text-cinema-textMuted">{activeMovie.releaseYear}</span>
                    <span className="text-white/30">•</span>
                    <span className="font-mono text-cinema-gold font-bold">
                      {formatDuration(activeMovie.runtimeMinutes)}
                    </span>
                    {activeMovie.genres?.length > 0 && (
                      <>
                        <span className="text-white/30">•</span>
                        <span className="text-gray-300">{activeMovie.genres.slice(0, 3).join(' / ')}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* BLOQUE MEDIO: Sinopsis & Matriz de Calificaciones Más Visible */}
                <div className="flex flex-col gap-2.5 sm:gap-4 py-1.5 sm:py-3 items-center md:items-start">
                  {/* Sinopsis de Impacto */}
                  <p
                    onClick={() => onSelectMovie(activeMovie)}
                    className="text-xs sm:text-sm md:text-base text-gray-200/95 leading-relaxed line-clamp-2 sm:line-clamp-3 font-normal cursor-pointer hover:text-white transition-colors"
                  >
                    {activeMovie.overview || 'Una de las propuestas más esperadas de la cartelera de autor de esta temporada.'}
                  </p>

                  {/* MATRIZ DE CALIFICACIONES (AMPLIADA Y NÍTIDA) */}
                  <div className="flex items-center justify-center md:justify-start gap-4 sm:gap-6 text-xs sm:text-sm font-mono pt-1 flex-wrap">
                    {/* Rating Oficial */}
                    <div className="flex items-baseline gap-1.5 sm:gap-2" title="Rating Oficial">
                      <span className="text-cinema-gold font-bold text-base sm:text-lg">★</span>
                      <span className="text-white font-black text-base sm:text-xl">{compositeScore.toFixed(1)}</span>
                      <span className="text-[10px] sm:text-xs text-cinema-gold/90 font-bold uppercase tracking-wider">OFICIAL</span>
                    </div>

                    {/* Tomatometer */}
                    {rtCritics != null && (
                      <div className="flex items-baseline gap-1 sm:gap-1.5 text-gray-200" title="Tomatometer Crítica">
                        <span className="text-sm sm:text-base">🍅</span>
                        <span className="font-bold text-white text-sm sm:text-base">{rtCritics}%</span>
                      </div>
                    )}

                    {/* Popcornmeter */}
                    {rtAudience != null && (
                      <div className="flex items-baseline gap-1 sm:gap-1.5 text-gray-200" title="Popcornmeter Audiencia">
                        <span className="text-sm sm:text-base">🍿</span>
                        <span className="font-bold text-white text-sm sm:text-base">{rtAudience}%</span>
                      </div>
                    )}

                    {/* IMDb */}
                    {imdbScore != null && (
                      <div className="flex items-baseline gap-1 sm:gap-1.5 text-gray-200" title="IMDb">
                        <span className="text-[9px] sm:text-[10px] font-sans font-bold bg-amber-400 text-black px-1.5 py-0.5 rounded">IMDb</span>
                        <span className="font-bold text-white text-sm sm:text-base">{imdbScore.toFixed(1)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* BLOQUE INFERIOR: Botones de Acción y Salas Responsive */}
                <div className="flex flex-col gap-2.5 sm:gap-3 pt-1 sm:pt-2 items-center md:items-start">
                  <div className="flex items-center justify-center md:justify-start gap-2.5 sm:gap-3.5 flex-wrap w-full sm:w-auto">
                    {/* Botón Principal Sólido Ampliado */}
                    <button
                      onClick={() => onSelectMovie(activeMovie)}
                      className="flex-1 sm:flex-initial px-4 sm:px-6 py-2.5 sm:py-3 rounded-full bg-white hover:bg-gray-100 text-black font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl transition-transform hover:scale-[1.03] active:scale-[0.98]"
                      title="Abrir la ficha cinéfila completa"
                    >
                      <Clapperboard className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                      <span>Ficha Completa</span>
                    </button>

                    {/* Botón Watchlist Sutil Ampliado */}
                    <button
                      onClick={handleToggleWatchlist}
                      disabled={savingWatchlist}
                      aria-label={isInWatchlist ? `Quitar ${activeMovie.title} de tu Watchlist` : `Guardar en tu Watchlist`}
                      className={`flex-1 sm:flex-initial px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-full text-xs sm:text-sm font-bold border transition-all flex items-center justify-center gap-1.5 sm:gap-2 ${
                        isInWatchlist
                          ? 'bg-cinema-gold/20 border-cinema-gold text-cinema-gold shadow-md shadow-amber-950/30'
                          : 'border-white/20 hover:border-white/50 text-gray-200 hover:text-white bg-transparent'
                      }`}
                    >
                      {isInWatchlist ? (
                        <>
                          <BookmarkCheck className="w-3.5 sm:w-4 h-3.5 sm:h-4 text-cinema-gold fill-cinema-gold" />
                          <span>En Watchlist</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 sm:w-4 h-3.5 sm:h-4 text-gray-300" />
                          <span>Quiero Verla</span>
                        </>
                      )}
                    </button>

                    {/* Tráiler Ampliado */}
                    {activeMovie.trailer && (
                      <a
                        href={activeMovie.trailer.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-gray-300 hover:text-white flex items-center gap-1.5 sm:gap-2 transition-colors hover:bg-white/5 rounded-full"
                        title="Ver tráiler en YouTube"
                      >
                        <YouTubeIcon className="w-3.5 sm:w-4 h-3.5 sm:h-4 text-red-500" />
                        <span>Tráiler</span>
                      </a>
                    )}

                    {/* Compartir Ampliado */}
                    <button
                      onClick={handleOpenShareModal}
                      className="p-2 sm:p-3 text-gray-300 hover:text-white hover:bg-white/5 rounded-full transition-colors"
                      title="Compartir"
                    >
                      <Share2 className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                    </button>
                  </div>

                  {/* Contexto de Salas Sutil */}
                  {activeMovie.theatersPlaying && activeMovie.theatersPlaying.length > 0 && (
                    <p className="text-[11px] sm:text-xs text-gray-400 font-mono text-center md:text-left">
                      Salas: <span className="text-gray-200 font-medium">{activeMovie.theatersPlaying.slice(0, 3).join(' • ')}</span>
                    </p>
                  )}
                </div>

              </div>
            </div>

            {/* ============================================================== */}
            {/* BANDA INFERIOR: CARRETE DE ESTRENOS CENTRADO HORIZONTALMENTE    */}
            {/* Solo rota y cambia la película activa; NO muestra ficha hover   */}
            {/* ============================================================== */}
            <div
              onWheel={handleWheelLoop}
              onTouchStart={handleReelTouchStart}
              onTouchEnd={handleReelTouchEnd}
              className="flex-shrink-0 pt-2 pb-1.5 border-t border-cinema-border/50"
            >
              <div className="flex items-center justify-between mb-1.5 px-1 max-w-4xl mx-auto">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-cinema-textMuted flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-cinema-gold" />
                    Estrenos en Cartelera
                  </span>
                  {n > 0 && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-cinema-gold">
                      {String(activeIdx + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={goToPrev}
                    aria-label="Ver estreno anterior en cartelera"
                    className="p-1.5 rounded-lg bg-cinema-card hover:bg-cinema-surface border border-cinema-border text-cinema-textMuted hover:text-white transition-colors"
                    title="Estreno anterior"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={goToNext}
                    aria-label="Ver siguiente estreno en cartelera"
                    className="p-1.5 rounded-lg bg-cinema-card hover:bg-cinema-surface border border-cinema-border text-cinema-textMuted hover:text-white transition-colors"
                    title="Siguiente estreno"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Riel de Miniaturas Pequeñas CENTRADAS (Sin scroll horizontal visible y con padding suficiente para no recortar) */}
              <div className="w-full flex items-center justify-center overflow-hidden py-1">
                <div
                  ref={reelContainerRef}
                  className="flex items-center justify-center gap-2.5 sm:gap-3 overflow-x-auto py-2 px-4 no-scrollbar scroll-smooth max-w-full"
                >
                  {movies.map((m, idx) => {
                    const isActive = idx === activeIdx;
                    return (
                      <button
                        key={m.id}
                        ref={isActive ? activeThumbRef : null}
                        onClick={() => triggerCrossfade(idx)}
                        className={`relative flex-shrink-0 w-14 sm:w-16 md:w-20 aspect-[2/3] rounded-xl overflow-hidden transition-all duration-300 text-left ${
                          isActive
                            ? 'ring-2 ring-cinema-gold scale-105 shadow-[0_6px_24px_rgba(229,169,60,0.45)] z-10'
                            : 'opacity-50 hover:opacity-90 filter grayscale-[20%] hover:grayscale-0'
                        }`}
                        title={`${m.title} (${m.releaseYear})`}
                      >
                        <img src={m.posterURL} alt={m.title} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-end p-1.5">
                          <span className="text-[10px] text-cinema-gold font-mono font-bold leading-none">
                            ★ {m.ratings.compositeScore?.toFixed(1) || 'N/A'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

          </div>
        ) : null}
      </section>

      {/* ============================================================== */}
      {/* MODAL MULTICANAL PARA COMPARTIR (WHATSAPP + CHATS)             */}
      {/* ============================================================== */}
      {isShareModalOpen && activeMovie && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="relative w-full max-w-md rounded-3xl bg-cinema-bg border border-cinema-border shadow-2xl p-6 flex flex-col gap-5">
            {/* Cabecera */}
            <div className="flex items-center justify-between border-b border-cinema-border pb-3">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-cinema-gold" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Compartir Estreno
                </h3>
              </div>
              <button
                onClick={() => setIsShareModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-cinema-textMuted hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Película a compartir */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-cinema-card border border-cinema-border">
              <img
                src={activeMovie.posterURL}
                alt={activeMovie.title}
                className="w-12 h-16 rounded-xl object-cover flex-shrink-0 border border-cinema-border"
              />
              <div className="flex flex-col leading-tight min-w-0">
                <span className="text-sm font-bold text-white truncate">{activeMovie.title}</span>
                <span className="text-xs text-cinema-textSecondary font-mono">{activeMovie.releaseYear}</span>
                <span className="text-xs text-cinema-gold font-mono font-bold mt-1">
                  ★ Rating Oficial {compositeScore.toFixed(1)} / 10
                </span>
              </div>
            </div>

            {/* OPCIÓN 1: WHATSAPP DIRECTO */}
            <button
              onClick={() => {
                handleShareWhatsApp();
                setIsShareModalOpen(false);
              }}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-black text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-950/40 transition-transform hover:scale-105 active:scale-95"
            >
              <WhatsAppIcon className="w-5 h-5 text-black" />
              <span>Enviar por WhatsApp</span>
            </button>

            {/* OPCIÓN 2: COPIAR ENLACE */}
            <button
              onClick={handleCopyLink}
              className="w-full py-3 rounded-2xl bg-cinema-surface hover:bg-cinema-card border border-cinema-border hover:border-cinema-gold/40 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              {copiedLink ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-400 font-bold">¡Enlace copiado al portapapeles!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-cinema-gold" />
                  <span>Copiar Enlace de Cartelera</span>
                </>
              )}
            </button>

            {/* OPCIÓN 3: CHAT CON AMIGOS DE MOVIESOCIAL */}
            {currentUser && friendsList.length > 0 && (
              <div className="flex flex-col gap-2 pt-2 border-t border-cinema-border">
                <span className="text-xs font-bold text-cinema-textMuted uppercase tracking-wider">
                  O envía por chat interno a un amigo:
                </span>
                <div className="max-h-40 overflow-y-auto flex flex-col gap-1.5 pr-1">
                  {friendsList.map((f) => (
                    <button
                      key={f.id}
                      onClick={async () => {
                        setSendingChatShare(true);
                        try {
                          await fetch('/api/chats/direct', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              senderId: currentUser.id,
                              receiverId: f.id,
                              initialMessage: `🎬 ¡Te recomiendo ver "${activeMovie.title}" (${activeMovie.releaseYear}) en cartelera! Rating Oficial: ${compositeScore.toFixed(1)}/10 🍿`,
                              sharedMovieId: activeMovie.id,
                              sharedMovieTitle: activeMovie.title,
                              sharedMoviePosterUrl: activeMovie.posterURL,
                              sharedMovieScore: compositeScore,
                            }),
                          });
                          setIsShareModalOpen(false);
                          onOpenChatWithFriend?.(f);
                        } catch (e) {
                          alert('Error enviando al chat');
                        } finally {
                          setSendingChatShare(false);
                        }
                      }}
                      disabled={sendingChatShare}
                      className="p-2 rounded-xl bg-cinema-card hover:bg-cinema-surface border border-cinema-border flex items-center justify-between text-left transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <img
                          src={f.avatarUrl}
                          alt={f.displayName}
                          className="w-7 h-7 rounded-full object-cover"
                        />
                        <span className="text-xs font-bold text-white">{f.displayName}</span>
                      </div>
                      <Send className="w-3.5 h-3.5 text-cinema-gold" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
