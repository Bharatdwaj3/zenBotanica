import BotanicalFacts from '../components/BotanicalFacts';
import GrowItYourself from '../components/GrowItYourself';
import FosterPlant from '../components/FosterPlant';
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { ArrowLeft, Leaf, Building2, Hash, Tag, Copy, FileText, Heart } from 'lucide-react';
import { getSpecimen, getSimilarSpecimens } from '../util/groveApi';
import { tendSpecimen as tendSpecimenRequest } from '../util/tendingApi';
import { addSpecimenToWishlist, removeSpecimenFromWishlist, fetchWishlist } from '../store/wishlistSlice';
import SimilarSpecimensRow from '../components/SimilarSpecimensRow';
import Plate from '../components/Plate';
import Stewardship from '../components/Stewardship';
import SpecimenContext from '../components/SpecimenContext';

const ContentDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const wishlistItems = useSelector((state) => state.wishlist.items);
  const { user } = useSelector((state) => state.avatar);
  const isAdmin = user?.role === 'curator';
  const [specimen, setSpecimen] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tending, setTending] = useState(false);
  const [tendMessage, setTendMessage] = useState('');
  const [error, setError] = useState('');
  const [similarByCultivator, setSimilarByCultivator] = useState([]);
  const [similarByKind, setSimilarByKind] = useState([]);

  const inWishlist = specimen ? wishlistItems.some((item) => item.specimenId === specimen.id) : false;

  useEffect(() => {
    if (user) dispatch(fetchWishlist());
  }, [user, dispatch]);

  useEffect(() => {
    const fetchSpecimen = async () => {
      try {
        const { data } = await getSpecimen(id);
        setSpecimen(data);
        getSimilarSpecimens(id).then((res) => {
          setSimilarByCultivator(res.data.byCultivator || []);
          setSimilarByKind(res.data.byKind || []);
        }).catch(() => {
          setSimilarByCultivator([]);
          setSimilarByKind([]);
        });
      } catch {
        setError('Failed to load plant details');
      } finally {
        setLoading(false);
      }
    };
    fetchSpecimen();
  }, [id]);

  const handleTend = async () => {
    setTending(true);
    setTendMessage('');
    try {
      await tendSpecimenRequest({ specimenId: Number(id) });
      setTendMessage('Plant tended successfully!');
      const { data } = await getSpecimen(id);
      setSpecimen(data);
    } catch (err) {
      setTendMessage(err.response?.data?.message || 'Failed to tend plant');
    } finally {
      setTending(false);
    }
  };

  const handleToggleWishlist = () => {
    if (!user) { navigate('/login'); return; }
    dispatch(inWishlist ? removeSpecimenFromWishlist(specimen.id) : addSpecimenToWishlist(specimen.id));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !specimen) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground px-6">
        <div className="text-center">
          <p className="text-red-500 mb-4">{error || 'Plant not found'}</p>
          <button onClick={() => navigate(-1)} className="text-primary hover:underline flex items-center gap-2">
            <ArrowLeft size={16} /> Go Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground pt-28 pb-20 px-6">
      <div className="mx-auto max-w-6xl">
        <button onClick={() => navigate(-1)} className="mb-6 flex items-center gap-2 text-foreground/60 transition-colors hover:text-foreground">
          <ArrowLeft size={20} /> Back to the Flora
        </button>

        <header className="mb-8 flex flex-col gap-4 border-b border-indochine/40 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.25em] text-foreground/55">Specimen plate</p>
            <h1 className="mt-1 font-display text-4xl font-bold leading-[1.05] tracking-tight md:text-5xl">{specimen.title}</h1>
          </div>
          <div className="flex items-start gap-4 md:max-w-xs md:text-right">
            <p className="font-accent text-lg italic leading-snug text-foreground/70">
              {specimen.cultivator}
              <span className="mt-1 flex items-center gap-2 text-base md:justify-end">
                <Building2 size={16} />
                {specimen.nursery}
              </span>
            </p>
            <button onClick={handleToggleWishlist} aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'} className="shrink-0 rounded-xl border border-indochine/40 p-2 transition-all hover:bg-foreground/5">
              <Heart size={22} className={inWishlist ? 'fill-primary text-primary' : 'text-foreground/60'} />
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="space-y-6 md:col-span-5 lg:col-span-4">
            <Plate className="p-3">
              <div className="relative aspect-[2/3] overflow-hidden rounded-b-md rounded-t-[7rem] bg-peach/60">
                {specimen.coverUrl ? (
                  <img src={specimen.coverUrl} alt={specimen.title} className="h-full w-full object-cover mix-blend-multiply" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Leaf size={64} className="text-foreground/15" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-temptress/90 px-4 py-2 font-display text-[0.7rem] font-bold uppercase tracking-[0.2em] text-ivory">
                  <span className="inline-flex items-center gap-1"><Hash size={12} />{specimen.accessionNumber}</span>
                  <span>Accession</span>
                </div>
              </div>
            </Plate>

            <Plate className="p-5">
              <p className="mb-4 flex items-center gap-2 text-sm text-foreground/70">
                <Copy size={16} />
                {specimen.availableStock} of {specimen.totalStock} copies available
              </p>
              <div className="flex flex-wrap gap-3">
                {isAdmin ? (
                  <button onClick={() => navigate(`/staff/new?edit=${id}`)} className="btn-primary">
                    Edit Plant
                  </button>
                ) : (
                  <button onClick={handleTend} disabled={tending || specimen.availableStock === 0} className="btn-primary disabled:opacity-50">
                    {tending ? 'Tending...' : 'Tend Plant'}
                  </button>
                )}

                {specimen.pdfUrl && (
                  <button onClick={() => navigate(`/read/${id}`)} className="btn-outline">
                    <FileText size={20} /> Read Now
                  </button>
                )}
              </div>
              {tendMessage && <p className={`mt-4 text-sm font-medium ${tendMessage.includes('success') ? 'text-rainforest' : 'text-berry'}`}>{tendMessage}</p>}
            </Plate>
          </div>

          <div className="space-y-6 md:col-span-7 lg:col-span-8">
            {(specimen.kind || []).length > 0 && !specimen.description && (
              <div className="flex flex-wrap items-center gap-2 px-1">
                <Tag size={16} className="text-foreground/55" />
                {specimen.kind.map((g) => (
                  <span key={g} className="rounded-full bg-temptress px-3 py-0.5 text-xs font-semibold uppercase tracking-wider text-ivory">{g.replace('_', ' ')}</span>
                ))}
              </div>
            )}
            {specimen.description && (
              <Plate className="p-6 md:p-8">
                {(specimen.kind || []).length > 0 && (
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    <Tag size={16} className="text-foreground/55" />
                    {specimen.kind.map((g) => (
                      <span key={g} className="rounded-full bg-temptress px-3 py-0.5 text-xs font-semibold uppercase tracking-wider text-ivory">{g.replace('_', ' ')}</span>
                    ))}
                  </div>
                )}
                <p className="leading-relaxed text-foreground/75">{specimen.description}</p>
              </Plate>
            )}
            <Plate className="p-6 md:p-8"><Stewardship specimen={specimen} /></Plate>
            <Plate className="p-6 md:p-8"><BotanicalFacts specimenId={specimen.id} /></Plate>
            <SpecimenContext specimenId={specimen.id} />
            <Plate className="p-6 md:p-8"><GrowItYourself specimenId={specimen.id} /></Plate>
          </div>
        </div>

        <Plate ledger className="mt-6 p-6 md:p-8"><FosterPlant specimen={specimen} /></Plate>

        <div className="mt-10 space-y-2">
          <SimilarSpecimensRow title="More from this cultivator" specimens={similarByCultivator} />
          <SimilarSpecimensRow title="More in this category" specimens={similarByKind} />
        </div>
      </div>
    </div>
  );
};

export default ContentDetails;
