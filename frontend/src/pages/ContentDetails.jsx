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
      <div className="max-w-4xl mx-auto">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-foreground/60 hover:text-foreground mb-8 transition-colors">
          <ArrowLeft size={20} /> Back to the Flora
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
          <div className="md:col-span-4">
            <div className="aspect-[2/3] rounded-2xl overflow-hidden border border-border shadow-2xl bg-card">
              {specimen.coverUrl ? (
                <img src={specimen.coverUrl} alt={specimen.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Leaf size={64} className="text-foreground/10" />
                </div>
              )}
            </div>
          </div>

          <div className="md:col-span-8 flex flex-col">
            <div className="flex items-start justify-between gap-4 mb-2">
              <h1 className="text-4xl font-black tracking-tight">{specimen.title}</h1>
              <button onClick={handleToggleWishlist} aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'} className="shrink-0 p-2 rounded-xl border border-border hover:bg-foreground/5 transition-all">
                <Heart size={22} className={inWishlist ? 'fill-primary text-primary' : 'text-foreground/60'} />
              </button>
            </div>
            <p className="text-xl text-foreground/60 mb-6 font-medium">{specimen.cultivator}</p>

            <div className="grid grid-cols-2 gap-6 mb-8">
              <div className="space-y-4 text-foreground/70">
                <div className="flex items-center gap-3"><Building2 size={18} /><span>{specimen.nursery}</span></div>
                <div className="flex items-center gap-3"><Hash size={18} /><span>Accession #: {specimen.accessionNumber}</span></div>
              </div>
              <div className="space-y-4 text-foreground/70">
                <div className="flex items-center gap-3"><Tag size={18} />
                  <div className="flex flex-wrap gap-1">
                    {specimen.kind.map(g => <span key={g} className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">{g.replace('_', ' ')}</span>)}
                  </div>
                </div>
                <div className="flex items-center gap-3"><Copy size={18} /><span>{specimen.availableStock} of {specimen.totalStock} copies available</span></div>
              </div>
            </div>

            {specimen.description && (
              <p className="text-foreground/70 leading-relaxed mb-8">{specimen.description}</p>
            )}

            <BotanicalFacts specimenId={specimen.id} />
            <GrowItYourself specimenId={specimen.id} />
            <FosterPlant specimen={specimen} />

            <div className="flex flex-wrap gap-4 mt-auto pt-8 border-t border-border">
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
            {tendMessage && <p className={`mt-4 text-sm font-medium ${tendMessage.includes('success') ? 'text-green-500' : 'text-red-500'}`}>{tendMessage}</p>}
          </div>
        </div>
        <SimilarSpecimensRow title="More from this cultivator" specimens={similarByCultivator} />
        <SimilarSpecimensRow title="More in this category" specimens={similarByKind} />
      </div>
    </div>
  );
};

export default ContentDetails;
