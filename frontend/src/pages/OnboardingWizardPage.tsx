import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CakeSlice,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  Lock,
  Palette,
  Share2,
  ShieldCheck,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Store,
  Users,
  type LucideIcon,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { SUPPORTED_LANGUAGES, resolveLanguageCode } from '../i18n';
import SEO from '../components/SEO';
import { Button } from '../components/ui/button';
import SetupLanguagePicker from '../components/onboarding/SetupLanguagePicker';
import { getGoogleStyleAvatar } from '../utils/avatarUtils';
import { isValidUpiId } from '../utils/qrCodeGenerator';
import posthog from '../lib/posthog';
import { posthogLogger } from '../lib/posthogLogger';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Puducherry', 'Chandigarh', 'Andaman and Nicobar', 'Lakshadweep',
  'Dadra and Nagar Haveli and Daman and Diu',
];

const UK_REGIONS = [
  'Greater London', 'South East', 'South West', 'North West', 'North East',
  'West Midlands', 'East Midlands', 'East of England', 'Yorkshire and the Humber',
  'Scotland', 'Wales', 'Northern Ireland',
];

const US_STATES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut',
  'Delaware', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa',
  'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan',
  'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire',
  'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio',
  'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota',
  'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia',
  'Wisconsin', 'Wyoming', 'District of Columbia',
];

const EU_COUNTRIES = [
  { code: 'AT', name: 'Austria', lang: 'de', capital: 'Vienna' },
  { code: 'BE', name: 'Belgium', lang: 'nl', capital: 'Brussels' },
  { code: 'BG', name: 'Bulgaria', lang: 'bg', capital: 'Sofia' },
  { code: 'HR', name: 'Croatia', lang: 'hr', capital: 'Zagreb' },
  { code: 'CY', name: 'Cyprus', lang: 'el', capital: 'Nicosia' },
  { code: 'CZ', name: 'Czech Republic', lang: 'cs', capital: 'Prague' },
  { code: 'DK', name: 'Denmark', lang: 'da', capital: 'Copenhagen' },
  { code: 'EE', name: 'Estonia', lang: 'et', capital: 'Tallinn' },
  { code: 'FI', name: 'Finland', lang: 'fi', capital: 'Helsinki' },
  { code: 'FR', name: 'France', lang: 'fr', capital: 'Paris' },
  { code: 'DE', name: 'Germany', lang: 'de', capital: 'Berlin' },
  { code: 'GR', name: 'Greece', lang: 'el', capital: 'Athens' },
  { code: 'HU', name: 'Hungary', lang: 'hu', capital: 'Budapest' },
  { code: 'IE', name: 'Ireland', lang: 'en-gb', capital: 'Dublin' },
  { code: 'IT', name: 'Italy', lang: 'it', capital: 'Rome' },
  { code: 'LV', name: 'Latvia', lang: 'lv', capital: 'Riga' },
  { code: 'LT', name: 'Lithuania', lang: 'lt', capital: 'Vilnius' },
  { code: 'LU', name: 'Luxembourg', lang: 'fr', capital: 'Luxembourg' },
  { code: 'MT', name: 'Malta', lang: 'mt', capital: 'Valletta' },
  { code: 'NL', name: 'Netherlands', lang: 'nl', capital: 'Amsterdam' },
  { code: 'PL', name: 'Poland', lang: 'pl', capital: 'Warsaw' },
  { code: 'PT', name: 'Portugal', lang: 'pt', capital: 'Lisbon' },
  { code: 'RO', name: 'Romania', lang: 'ro', capital: 'Bucharest' },
  { code: 'SK', name: 'Slovakia', lang: 'sk', capital: 'Bratislava' },
  { code: 'SI', name: 'Slovenia', lang: 'sl', capital: 'Ljubljana' },
  { code: 'ES', name: 'Spain', lang: 'es', capital: 'Madrid' },
  { code: 'SE', name: 'Sweden', lang: 'sv', capital: 'Stockholm' },
];

type Region = 'IN' | 'UK' | 'US' | 'EU' | 'OTHER';
type PaymentMethod = 'upi' | 'razorpay' | 'stripe' | 'cod';

interface RetailCategory {
  id: string;
  name: string;
  icon: LucideIcon;
  desc: string;
  isService: boolean;
  businessType: 'retail' | 'service';
}

const RETAIL_CATEGORIES: RetailCategory[] = [
  { id: 'grocery', name: 'Grocery & Kirana', icon: ShoppingBasket, desc: 'Daily staples, packaged food', isService: false, businessType: 'retail' },
  { id: 'fashion', name: 'Fashion & Boutique', icon: Shirt, desc: 'Apparel, footwear, jewellery', isService: false, businessType: 'retail' },
  { id: 'bakery', name: 'Bakery & Sweets', icon: CakeSlice, desc: 'Cakes, dairy, fresh bakes', isService: false, businessType: 'retail' },
  { id: 'electronics', name: 'Electronics & Mobile', icon: Smartphone, desc: 'Devices, accessories, repairs', isService: false, businessType: 'retail' },
  { id: 'artisan', name: 'Artisan & Craft', icon: Palette, desc: 'Handmade goods, homeware', isService: false, businessType: 'retail' },
  { id: 'general', name: 'General Retail', icon: Store, desc: 'Stationery, hardware, gifts', isService: false, businessType: 'retail' },
  { id: 'coaching', name: 'Coaching & Services', icon: Users, desc: 'Classes, wellness, bookings', isService: true, businessType: 'service' },
];

const POPULAR_INDIAN_CITIES = [
  { city: 'Mumbai', state: 'Maharashtra' },
  { city: 'Delhi', state: 'Delhi' },
  { city: 'Bengaluru', state: 'Karnataka' },
  { city: 'Jaipur', state: 'Rajasthan' },
  { city: 'Ahmedabad', state: 'Gujarat' },
  { city: 'Kolkata', state: 'West Bengal' },
];

const POPULAR_UK_CITIES = [
  { city: 'London', region: 'Greater London' },
  { city: 'Manchester', region: 'North West' },
  { city: 'Birmingham', region: 'West Midlands' },
  { city: 'Edinburgh', region: 'Scotland' },
  { city: 'Cardiff', region: 'Wales' },
  { city: 'Belfast', region: 'Northern Ireland' },
];

const CITY_TO_STATE_MAP: Record<string, string> = {
  mumbai: 'Maharashtra', bombay: 'Maharashtra', pune: 'Maharashtra', nagpur: 'Maharashtra',
  thane: 'Maharashtra', nashik: 'Maharashtra', delhi: 'Delhi', 'new delhi': 'Delhi',
  bengaluru: 'Karnataka', bangalore: 'Karnataka', mysuru: 'Karnataka',
  jaipur: 'Rajasthan', jodhpur: 'Rajasthan', udaipur: 'Rajasthan',
  ahmedabad: 'Gujarat', surat: 'Gujarat', vadodara: 'Gujarat', rajkot: 'Gujarat',
  kolkata: 'West Bengal', calcutta: 'West Bengal',
  chennai: 'Tamil Nadu', madras: 'Tamil Nadu', coimbatore: 'Tamil Nadu',
  hyderabad: 'Telangana', secunderabad: 'Telangana',
  lucknow: 'Uttar Pradesh', kanpur: 'Uttar Pradesh', noida: 'Uttar Pradesh', varanasi: 'Uttar Pradesh',
  chandigarh: 'Chandigarh', bhopal: 'Madhya Pradesh', indore: 'Madhya Pradesh',
  patna: 'Bihar', kochi: 'Kerala', cochin: 'Kerala', thiruvananthapuram: 'Kerala',
  guwahati: 'Assam', bhubaneswar: 'Odisha', dehradun: 'Uttarakhand',
  ranchi: 'Jharkhand', raipur: 'Chhattisgarh', amritsar: 'Punjab', ludhiana: 'Punjab',
  shimla: 'Himachal Pradesh', panaji: 'Goa', goa: 'Goa',
  gurugram: 'Haryana', gurgaon: 'Haryana', faridabad: 'Haryana',
};

const REGION_META: Record<Region, { label: string; currency: string; symbol: string; countryDefault: string }> = {
  IN: { label: 'India', currency: 'INR', symbol: '₹', countryDefault: 'India' },
  UK: { label: 'UK', currency: 'GBP', symbol: '£', countryDefault: 'United Kingdom' },
  US: { label: 'US', currency: 'USD', symbol: '$', countryDefault: 'United States' },
  EU: { label: 'Europe', currency: 'EUR', symbol: '€', countryDefault: 'Germany' },
  OTHER: { label: 'Global', currency: 'USD', symbol: '$', countryDefault: 'Canada' },
};

function getInitialRegion(userMarket?: string): Region {
  if (userMarket === 'UK') return 'UK';
  if (userMarket === 'US') return 'US';
  if (userMarket === 'EU') return 'EU';
  if (userMarket === 'OTHER') return 'OTHER';
  if (typeof navigator !== 'undefined') {
    const lang = navigator.language?.toLowerCase() || '';
    if (lang === 'en-gb') return 'UK';
    if (lang === 'en-us') return 'US';
  }
  return 'IN';
}

export default function OnboardingWizardPage() {
  const navigate = useNavigate();
  const { user, setOrganizationContext, updateUser } = useAuth();
  const { language, setLanguage } = useLanguage();

  const [step, setStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);
  const [showAddressAccordion, setShowAddressAccordion] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Language state: tracks explicit manual override vs automatic geo/browser detection
  const userPickedLanguageRef = useRef<boolean>(false);
  useEffect(() => {
    try {
      if (localStorage.getItem('fera_language') !== null) {
        userPickedLanguageRef.current = true;
      }
    } catch {}
  }, []);
  const [selectedLanguage, setSelectedLanguage] = useState<string>(() => {
    try {
      const stored = localStorage.getItem('fera_language');
      if (stored) return resolveLanguageCode(stored);
    } catch {}
    if (user?.preferred_language) return resolveLanguageCode(user.preferred_language);
    if (typeof navigator !== 'undefined' && navigator.language) {
      return resolveLanguageCode(navigator.language);
    }
    return resolveLanguageCode(language);
  });
  const [detectedLabel, setDetectedLabel] = useState<string | null>(null);
  const [isAutoDetected, setIsAutoDetected] = useState<boolean>(false);

  // Logo / Shop Photo
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [profilePicture, setProfilePicture] = useState<string | null>(() => user?.profile_picture || null);

  // Shop Details
  const [shopName, setShopName] = useState(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const paramShop = urlParams.get('shopName');
      if (paramShop) return paramShop;
      const claimed = localStorage.getItem('ferasetu_claimed_shop_name');
      if (claimed) return claimed;
    } catch {}
    return user?.business_name || '';
  });

  const [selectedCategory, setSelectedCategory] = useState<string>('grocery');

  const initialRegion = useMemo(() => getInitialRegion(user?.market), [user?.market]);
  const [region, setRegion] = useState<Region>(initialRegion);
  const [country, setCountry] = useState<string>(() => REGION_META[initialRegion].countryDefault);
  const [city, setCity] = useState<string>(() => {
    if (initialRegion === 'UK') return 'London';
    if (initialRegion === 'US') return 'New York';
    if (initialRegion === 'EU') return 'Berlin';
    if (initialRegion === 'OTHER') return 'Toronto';
    return 'Mumbai';
  });
  const [district, setDistrict] = useState<string>(() => {
    if (initialRegion === 'UK') return 'Greater London';
    if (initialRegion === 'US') return 'New York County';
    if (initialRegion === 'EU') return 'Berlin';
    if (initialRegion === 'OTHER') return 'Ontario';
    return 'Mumbai';
  });
  const [state, setState] = useState<string>(() => {
    if (initialRegion === 'UK') return 'Greater London';
    if (initialRegion === 'US') return 'New York';
    return 'Maharashtra';
  });
  const [customState, setCustomState] = useState<string>('');
  const [address, setAddress] = useState<string>('');

  // Payments
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() => {
    const existing = (user as { payment_method?: string } | null)?.payment_method;
    if (existing === 'upi' || existing === 'razorpay' || existing === 'stripe' || existing === 'cod') {
      return existing;
    }
    return initialRegion === 'IN' ? 'upi' : 'stripe';
  });
  const [upiId, setUpiId] = useState<string>(() => {
    if (user?.upi_id) return user.upi_id;
    try {
      return localStorage.getItem('fera_upi_id') || '';
    } catch {
      return '';
    }
  });
  const [acceptCod, setAcceptCod] = useState<boolean>(true);
  const [razorpayKeyId, setRazorpayKeyId] = useState<string>('');
  const [razorpayKeySecret, setRazorpayKeySecret] = useState<string>('');
  const [stripePublishableKey, setStripePublishableKey] = useState<string>('');
  const [stripeSecretKey, setStripeSecretKey] = useState<string>('');
  const [paymentTouched, setPaymentTouched] = useState<boolean>(false);

  // Step 2 confirmation data
  const [createdData, setCreatedData] = useState<{
    organization: Record<string, any>;
    store_slug: string;
    store_url: string;
    payment_summary: string;
    language_label: string;
    region_summary: string;
  } | null>(null);

  // Smart region & language detection on mount (never overrides an explicit user choice)
  useEffect(() => {
    let active = true;
    const hasStoredChoice = (() => {
      try {
        return localStorage.getItem('fera_language') !== null;
      } catch {
        return false;
      }
    })();

    fetch('/api/geo')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;

        const geoCountry = String(data.country || '').toUpperCase();
        const geoRegion = String(data.region || data.market || '').toUpperCase();
        const geoLang = data.suggestedLanguage ? resolveLanguageCode(String(data.suggestedLanguage)) : null;

        // Auto-apply region defaults if user hasn't started typing a different market
        if (geoCountry === 'GB' || geoCountry === 'UK' || geoRegion === 'UK') {
          setRegion('UK');
          setCountry('United Kingdom');
          setCity((prev) => (prev === 'Mumbai' ? (data.city || 'London') : prev));
          setDistrict((prev) => (prev === 'Mumbai' ? (data.subdivision || 'Greater London') : prev));
          setState((prev) => (prev === 'Maharashtra' ? 'Greater London' : prev));
          setPaymentMethod((prev) => (prev === 'upi' && !upiId ? 'stripe' : prev));
          if (!hasStoredChoice && !userPickedLanguageRef.current) {
            setSelectedLanguage('en-gb');
            setDetectedLabel('United Kingdom');
            setIsAutoDetected(true);
            setLanguage('en-gb');
          }
          return;
        }

        if (geoRegion === 'EU') {
          const matchedEu = EU_COUNTRIES.find((c) => c.code === geoCountry);
          setRegion('EU');
          if (matchedEu) {
            setCountry(matchedEu.name);
            setCity((prev) => (prev === 'Mumbai' ? (data.city || matchedEu.capital) : prev));
            setDistrict((prev) => (prev === 'Mumbai' ? (data.city || matchedEu.capital) : prev));
          }
          setPaymentMethod((prev) => (prev === 'upi' && !upiId ? 'stripe' : prev));
          if (!hasStoredChoice && !userPickedLanguageRef.current && geoLang) {
            setSelectedLanguage(geoLang);
            setDetectedLabel(matchedEu?.name || 'Europe');
            setIsAutoDetected(true);
            setLanguage(geoLang);
          }
          return;
        }

        if (geoRegion === 'US' || geoCountry === 'US') {
          setRegion('US');
          setCountry('United States');
          setCity((prev) => (prev === 'Mumbai' ? (data.city || 'New York') : prev));
          setState((prev) => (prev === 'Maharashtra' ? (US_STATES.includes(data.subdivision) ? data.subdivision : 'New York') : prev));
          setPaymentMethod((prev) => (prev === 'upi' && !upiId ? 'stripe' : prev));
          if (!hasStoredChoice && !userPickedLanguageRef.current) {
            setSelectedLanguage('en');
            setDetectedLabel('United States');
            setIsAutoDetected(true);
            setLanguage('en');
          }
          return;
        }

        if ((geoRegion === 'IN' || geoCountry === 'IN') && !hasStoredChoice && !userPickedLanguageRef.current && geoLang) {
          setSelectedLanguage(geoLang);
          setDetectedLabel(data.subdivision || 'India');
          setIsAutoDetected(true);
          setLanguage(geoLang);
        }
      })
      .catch(() => {
        // Silent graceful fallback to browser locale
        if (!active || hasStoredChoice || userPickedLanguageRef.current) return;
        const browserLocale = typeof navigator !== 'undefined' ? navigator.language?.toLowerCase() : '';
        if (browserLocale === 'en-gb') {
          setRegion('UK');
          setCountry('United Kingdom');
          setCity('London');
          setDistrict('Greater London');
          setState('Greater London');
          setPaymentMethod('stripe');
          setSelectedLanguage('en-gb');
          setDetectedLabel('United Kingdom');
          setIsAutoDetected(true);
        }
      });

    return () => {
      active = false;
    };
  }, [setLanguage, upiId]);

  const effectiveState = region === 'IN' || region === 'US' || region === 'UK' ? state : customState;
  const suggestedSlug = (shopName.trim() || 'my-shop')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'my-shop';

  const selectedLanguageObj = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === selectedLanguage) || SUPPORTED_LANGUAGES[0],
    [selectedLanguage]
  );

  const activeRegionMeta = REGION_META[region];
  const seedForAvatar = user?.name || user?.email || shopName || 'Shopkeeper';
  const effectiveAvatar = profilePicture || getGoogleStyleAvatar(seedForAvatar);

  const handleLanguageChange = (code: string) => {
    const resolved = resolveLanguageCode(code);
    userPickedLanguageRef.current = true;
    setSelectedLanguage(resolved);
    setIsAutoDetected(false);
    setDetectedLabel(null);
    setLanguage(resolved);
  };

  const handleSelectRegion = (newRegion: Region) => {
    setRegion(newRegion);
    const meta = REGION_META[newRegion];
    if (newRegion === 'IN') {
      setCountry('India');
      if (!POPULAR_INDIAN_CITIES.some((c) => c.city === city) && (city === 'London' || city === 'Berlin' || city === 'New York' || city === 'Toronto')) {
        setCity('Mumbai');
        setDistrict('Mumbai');
      }
      if (!INDIAN_STATES.includes(state)) setState('Maharashtra');
      if (paymentMethod === 'stripe' && !stripePublishableKey) setPaymentMethod('upi');
      if (!userPickedLanguageRef.current && selectedLanguage === 'en-gb') {
        setSelectedLanguage('en');
        setLanguage('en');
      }
    } else if (newRegion === 'UK') {
      setCountry('United Kingdom');
      if (!POPULAR_UK_CITIES.some((c) => c.city === city)) {
        setCity('London');
        setDistrict('Greater London');
      }
      if (!UK_REGIONS.includes(state)) setState('Greater London');
      if (paymentMethod === 'upi' && !upiId) setPaymentMethod('stripe');
      if (!userPickedLanguageRef.current) {
        setSelectedLanguage('en-gb');
        setLanguage('en-gb');
        setDetectedLabel('United Kingdom');
        setIsAutoDetected(true);
      }
    } else if (newRegion === 'US') {
      setCountry('United States');
      if (city === 'Mumbai' || city === 'London' || city === 'Berlin' || city === 'Toronto') {
        setCity('New York');
        setDistrict('New York County');
      }
      if (!US_STATES.includes(state)) setState('New York');
      if (paymentMethod === 'upi' && !upiId) setPaymentMethod('stripe');
      if (!userPickedLanguageRef.current && selectedLanguage === 'en-gb') {
        setSelectedLanguage('en');
        setLanguage('en');
      }
    } else if (newRegion === 'EU') {
      const euMatch = EU_COUNTRIES.find((c) => c.name === country) || EU_COUNTRIES.find((c) => c.code === 'DE')!;
      setCountry(euMatch.name);
      if (city === 'Mumbai' || city === 'London' || city === 'New York' || city === 'Toronto') {
        setCity(euMatch.capital);
        setDistrict(euMatch.capital);
      }
      if (paymentMethod === 'upi' && !upiId) setPaymentMethod('stripe');
      if (!userPickedLanguageRef.current) {
        setSelectedLanguage(euMatch.lang);
        setLanguage(euMatch.lang);
        setDetectedLabel(euMatch.name);
        setIsAutoDetected(true);
      }
    } else {
      setCountry(meta.countryDefault);
      if (city === 'Mumbai' || city === 'London' || city === 'Berlin' || city === 'New York') {
        setCity('Toronto');
        setDistrict('Ontario');
      }
      if (!customState) setCustomState('Ontario');
      if (paymentMethod === 'upi' && !upiId) setPaymentMethod('stripe');
    }
  };

  const handleSelectEuCountry = (countryName: string) => {
    setCountry(countryName);
    const found = EU_COUNTRIES.find((c) => c.name === countryName);
    if (found) {
      if (!city || EU_COUNTRIES.some((c) => c.capital === city)) {
        setCity(found.capital);
        setDistrict(found.capital);
      }
      if (!userPickedLanguageRef.current) {
        setSelectedLanguage(found.lang);
        setLanguage(found.lang);
        setDetectedLabel(found.name);
        setIsAutoDetected(true);
      }
    }
  };

  const handleSelectCityPreset = (presetCity: string, presetState: string) => {
    setCity(presetCity);
    setDistrict(presetCity);
    setState(presetState);
  };

  const handleCityChange = (newCity: string) => {
    setCity(newCity);
    setDistrict(newCity);
    if (region === 'IN') {
      const normalized = newCity.trim().toLowerCase();
      if (CITY_TO_STATE_MAP[normalized]) {
        setState(CITY_TO_STATE_MAP[normalized]);
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Choose a PNG, JPG, or WebP image file.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Keep the image under 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setProfilePicture(dataUrl);
      if (updateUser) updateUser({ profile_picture: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setProfilePicture(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (updateUser) updateUser({ profile_picture: '' });
  };

  const handleCopyStoreLink = async () => {
    if (!createdData?.store_url) return;
    try {
      await navigator.clipboard.writeText(createdData.store_url);
      setCopiedLink(true);
      toast.success('Store link copied.');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      toast.error('Could not copy link. Select and copy it manually.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!shopName.trim() || shopName.trim().length < 2) {
      toast.error('Enter your shop or business name (at least 2 characters).');
      return;
    }

    const effectiveCity = city.trim() || (region === 'UK' ? 'London' : region === 'US' ? 'New York' : region === 'EU' ? 'Berlin' : 'Mumbai');
    const effectiveDistrict = district.trim() || effectiveCity;
    const finalState = effectiveState.trim() || (region === 'UK' ? 'Greater London' : region === 'US' ? 'New York' : region === 'EU' ? effectiveCity : 'Maharashtra');
    const finalCountry = country.trim() || activeRegionMeta.countryDefault;

    const selectedCatObj = RETAIL_CATEGORIES.find((c) => c.id === selectedCategory);
    const isService = Boolean(selectedCatObj?.isService || selectedCategory === 'coaching');
    const businessType: 'retail' | 'service' = isService ? 'service' : 'retail';

    const cleanUpi = upiId.trim();
    const cleanRzpId = razorpayKeyId.trim();
    const cleanRzpSecret = razorpayKeySecret.trim();
    const cleanStripePk = stripePublishableKey.trim();
    const cleanStripeSk = stripeSecretKey.trim();

    if (paymentMethod === 'upi' && cleanUpi.length > 0 && !isValidUpiId(cleanUpi)) {
      setPaymentTouched(true);
      toast.error('Enter a valid UPI ID, such as shopname@okhdfcbank.');
      return;
    }

    if (paymentMethod === 'razorpay' && ((cleanRzpId && !cleanRzpSecret) || (!cleanRzpId && cleanRzpSecret))) {
      toast.error('Enter both Razorpay Key ID and Key Secret, or leave both empty for later.');
      return;
    }

    if (paymentMethod === 'stripe' && ((cleanStripePk && !cleanStripeSk) || (!cleanStripePk && cleanStripeSk))) {
      toast.error('Enter both Stripe Publishable Key and Secret Key, or leave both empty for later.');
      return;
    }

    const effectivePaymentMethod: PaymentMethod =
      paymentMethod === 'upi' && !cleanUpi
        ? 'cod'
        : paymentMethod === 'razorpay' && !(cleanRzpId && cleanRzpSecret)
        ? 'cod'
        : paymentMethod === 'stripe' && !(cleanStripePk && cleanStripeSk)
        ? 'cod'
        : paymentMethod;

    const paymentSummary =
      effectivePaymentMethod === 'upi'
        ? `UPI (${cleanUpi})${acceptCod ? ' and Cash' : ''}`
        : effectivePaymentMethod === 'razorpay'
        ? `Razorpay connected${acceptCod ? ' and Cash' : ''}`
        : effectivePaymentMethod === 'stripe'
        ? `Stripe connected${acceptCod ? ' and Cash' : ''}`
        : 'Cash and counter pay (add online payments anytime)';

    setSubmitting(true);
    try {
      const payload = {
        name: shopName.trim(),
        address: address.trim(),
        city: effectiveCity,
        district: effectiveDistrict,
        state: finalState,
        country: finalCountry,
        market: region,
        preferred_language: selectedLanguage,
        storefront_language: selectedLanguage,
        profile_picture: effectiveAvatar,
        category: selectedCategory,
        isService,
        is_service: isService,
        businessType,
        business_type: businessType,
        payment_method: effectivePaymentMethod,
        upi_id: cleanUpi && isValidUpiId(cleanUpi) ? cleanUpi : undefined,
        accept_cod: acceptCod,
        razorpay_key_id: effectivePaymentMethod === 'razorpay' ? cleanRzpId : undefined,
        razorpay_key_secret: effectivePaymentMethod === 'razorpay' ? cleanRzpSecret : undefined,
        stripe_publishable_key: effectivePaymentMethod === 'stripe' ? cleanStripePk : undefined,
        stripe_secret_key: effectivePaymentMethod === 'stripe' ? cleanStripeSk : undefined,
        invitations: [],
      };

      const { data } = await api.post('/organizations', payload);

      try {
        localStorage.setItem('fera_language', selectedLanguage);
        localStorage.setItem('fera_accept_cod', String(acceptCod));
        localStorage.setItem('fera_payment_method', effectivePaymentMethod);
        if (cleanUpi && isValidUpiId(cleanUpi)) {
          localStorage.setItem('fera_upi_id', cleanUpi);
          localStorage.setItem('fera_payment_configured', 'true');
        } else if (effectivePaymentMethod === 'razorpay' || effectivePaymentMethod === 'stripe') {
          localStorage.setItem('fera_payment_configured', 'true');
        }
      } catch {}

      if (data.organization) {
        setOrganizationContext(data.organization);
      }

      const storeSlug = data.store_slug || data.organization?.store_slug || suggestedSlug;
      const storeUrl = data.store_url || `https://${storeSlug}.ferasetu.store`;

      setCreatedData({
        organization: data.organization,
        store_slug: storeSlug,
        store_url: storeUrl,
        payment_summary: paymentSummary,
        language_label:
          selectedLanguageObj.nativeName === selectedLanguageObj.englishName
            ? selectedLanguageObj.nativeName
            : `${selectedLanguageObj.nativeName} (${selectedLanguageObj.englishName})`,
        region_summary: `${effectiveCity}, ${finalCountry} · ${activeRegionMeta.symbol} ${activeRegionMeta.currency}`,
      });

      posthog.capture('organization_created', {
        market: region,
        category: selectedCategory,
        payment_method: effectivePaymentMethod,
        preferred_language: selectedLanguage,
        fast_onboarding: true,
      });

      posthogLogger.info('Shop setup completed', {
        workflow: 'fast_organization_onboarding',
        market: region,
        preferred_language: selectedLanguage,
        payment_method: effectivePaymentMethod,
        store_slug: storeSlug,
      });

      if (updateUser) {
        updateUser({
          business_name: shopName.trim(),
          preferred_language: selectedLanguage,
          profile_picture: effectiveAvatar,
          upi_id: cleanUpi && isValidUpiId(cleanUpi) ? cleanUpi : undefined,
          payment_method: effectivePaymentMethod,
          payment_settings: {
            primary_method: effectivePaymentMethod,
            upi_id: cleanUpi && isValidUpiId(cleanUpi) ? cleanUpi : null,
            accept_upi: Boolean(cleanUpi && isValidUpiId(cleanUpi)),
            accept_cod: acceptCod,
            razorpay_configured: effectivePaymentMethod === 'razorpay',
            stripe_configured: effectivePaymentMethod === 'stripe',
          },
        });
      }

      setStep(2);
      toast.success('Your shop is live.');
    } catch (err: any) {
      posthogLogger.warn('Shop setup request failed', {
        workflow: 'fast_organization_onboarding',
        market: region,
        http_status: Number(err?.response?.status || 0),
      });
      const serverErr =
        typeof err.response?.data === 'object'
          ? err.response.data?.error || err.response.data?.message
          : typeof err.response?.data === 'string' && err.response.data.trim()
          ? err.response.data
          : null;
      toast.error(serverErr || err.message || 'Could not create your shop. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappShareText = encodeURIComponent(
    selectedLanguage === 'hi' || selectedLanguage === 'hi-latn'
      ? `नमस्ते! हमारी दुकान "${shopName || 'Shop'}" अब FeraSetu पर ऑनलाइन है। सीधे ऑर्डर करें:\n${createdData?.store_url || ''}\n0% कमीशन।`
      : `Our shop "${shopName || 'Shop'}" is now online on FeraSetu. Browse products and order directly:\n${createdData?.store_url || ''}\n0% commission.`
  );

  const selectedCatMeta = RETAIL_CATEGORIES.find((c) => c.id === selectedCategory) || RETAIL_CATEGORIES[0];
  const SelectedCatIcon = selectedCatMeta.icon;

  const paymentOptions: { id: PaymentMethod; label: string; sub: string; icon: LucideIcon }[] =
    region === 'IN'
      ? [
          { id: 'upi', label: 'UPI ID', sub: '0% fee', icon: Smartphone },
          { id: 'razorpay', label: 'Razorpay', sub: 'Cards & UPI', icon: CreditCard },
          { id: 'stripe', label: 'Stripe', sub: 'Global cards', icon: Globe },
          { id: 'cod', label: 'Cash / Later', sub: 'Set up anytime', icon: Banknote },
        ]
      : [
          { id: 'stripe', label: 'Stripe', sub: 'Cards & wallets', icon: CreditCard },
          { id: 'razorpay', label: 'Razorpay', sub: 'India payments', icon: Smartphone },
          { id: 'upi', label: 'UPI ID', sub: 'India instant', icon: Globe },
          { id: 'cod', label: 'Cash / Later', sub: 'Set up anytime', icon: Banknote },
        ];

  return (
    <>
      <SEO title="Set up your shop · FeraSetu" noindex />
      <div className="min-h-screen bg-[#F7F8FA] text-slate-900 font-sans">
        {/* Minimal top bar */}
        <header className="border-b border-slate-200/80 bg-white">
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <img src="/logo-official.png" alt="FeraSetu" className="h-7 w-auto object-contain" />
            <div className="flex items-center gap-4 text-xs sm:text-sm text-slate-600">
              <span className="hidden sm:inline">0% marketplace commission</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">|</span>
              <span className="font-medium text-slate-700 tabular-nums">
                Step {step} of 2
              </span>
            </div>
          </div>
        </header>

        <main className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
          {step === 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* LEFT: Focused Setup Form */}
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-6 sm:p-8">
                <div className="mb-7">
                  <h1 className="font-['Plus_Jakarta_Sans',Inter,system-ui,sans-serif] text-2xl sm:text-[28px] font-bold text-slate-900 tracking-tight leading-tight">
                    Set up your shop
                  </h1>
                  <p className="text-sm text-slate-600 mt-1.5 max-w-[54ch] leading-relaxed">
                    Choose your language, name your store, and pick how customers pay. You can change any of these later in Settings.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-7">
                  {/* SECTION: Language & Region */}
                  <section aria-labelledby="setup-lang-heading" className="space-y-5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 id="setup-lang-heading" className="text-base font-semibold text-slate-900">
                        Language &amp; region
                      </h2>
                      <span className="text-xs text-slate-600 tabular-nums">
                        {activeRegionMeta.symbol} {activeRegionMeta.currency}
                      </span>
                    </div>

                    <SetupLanguagePicker
                      value={selectedLanguage}
                      onChange={handleLanguageChange}
                      detectedLabel={detectedLabel}
                      isAutoDetected={isAutoDetected}
                    />

                    <div>
                      <span className="block text-sm font-medium text-slate-900 mb-2">
                        Store region
                      </span>
                      {/* Flat wayfinding region bar (nav-rule.md compliant) */}
                      <div
                        role="tablist"
                        aria-label="Store region"
                        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100/90 w-full sm:w-fit"
                      >
                        {(['IN', 'UK', 'US', 'EU', 'OTHER'] as Region[]).map((code) => {
                          const active = region === code;
                          return (
                            <button
                              key={code}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => handleSelectRegion(code)}
                              data-testid={`region-tab-${code.toLowerCase()}`}
                              className={`flex-1 sm:flex-none min-h-[38px] px-3.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-white text-[#0052FF] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {REGION_META[code].label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </section>

                  {/* SECTION: Shop Identity */}
                  <section aria-labelledby="setup-shop-heading" className="pt-7 border-t border-slate-100 space-y-5">
                    <h2 id="setup-shop-heading" className="text-base font-semibold text-slate-900">
                      Shop details
                    </h2>

                    {/* Compact Logo Row (zero nested border card) */}
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        aria-label="Upload shop logo or photo"
                        className="relative w-14 h-14 rounded-full bg-slate-100 hover:bg-slate-200/80 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0052FF]"
                      >
                        {profilePicture ? (
                          <img src={profilePicture} alt="Store logo" className="w-full h-full object-cover" />
                        ) : (
                          <Camera size={20} strokeWidth={1.75} className="text-slate-500" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            {profilePicture ? 'Change logo' : 'Upload logo'}
                          </Button>
                          {profilePicture && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={handleRemoveImage}
                              className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          Optional. PNG, JPG, or WebP up to 2MB.
                        </p>
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleFileSelect}
                        className="hidden"
                      />
                    </div>

                    {/* Shop Name */}
                    <div>
                      <label htmlFor="onboarding-shop-name" className="block text-sm font-medium text-slate-900 mb-1.5">
                        Shop or business name <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="onboarding-shop-name"
                        type="text"
                        required
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        placeholder={
                          region === 'UK'
                            ? 'e.g. Baker Street Grocers or Maya Studio'
                            : region === 'EU'
                            ? 'e.g. Atelier Martin or Berlin Roasters'
                            : 'e.g. Ramesh Kirana Store or Maya Boutique'
                        }
                        className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-base font-medium placeholder:text-slate-400 placeholder:font-normal outline-none transition-colors focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                        autoFocus
                      />
                      <p className="mt-1.5 text-xs text-slate-600 flex items-center gap-1.5 min-w-0">
                        <Globe size={14} strokeWidth={1.75} className="text-slate-400 shrink-0" />
                        <span className="truncate">
                          Store address:{' '}
                          <span className="font-semibold text-[#0052FF]">{suggestedSlug}.ferasetu.store</span>
                        </span>
                      </p>
                    </div>

                    {/* Business Type */}
                    <div>
                      <span className="block text-sm font-medium text-slate-900 mb-2">
                        What do you sell?
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {RETAIL_CATEGORIES.map((cat) => {
                          const Icon = cat.icon;
                          const isSelected = selectedCategory === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setSelectedCategory(cat.id)}
                              data-testid={`category-card-${cat.id}`}
                              className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-3 ${
                                isSelected
                                  ? 'border-[#0052FF] bg-[#EFF6FF] text-[#0052FF]'
                                  : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              <Icon
                                size={18}
                                strokeWidth={1.75}
                                className={isSelected ? 'text-[#0052FF] shrink-0' : 'text-slate-500 shrink-0'}
                              />
                              <span className="min-w-0 flex-1">
                                <span className={`block text-sm font-medium leading-tight ${isSelected ? 'text-[#0052FF]' : 'text-slate-900'}`}>
                                  {cat.name}
                                </span>
                                <span className="block text-xs text-slate-600 leading-tight mt-0.5 truncate">
                                  {cat.desc}
                                </span>
                              </span>
                              {isSelected && <Check size={16} strokeWidth={2} className="shrink-0 text-[#0052FF]" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </section>

                  {/* SECTION: Location */}
                  <section aria-labelledby="setup-location-heading" className="pt-7 border-t border-slate-100 space-y-4">
                    <h2 id="setup-location-heading" className="text-base font-semibold text-slate-900">
                      Location
                    </h2>

                    {region === 'IN' && (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="onboarding-city-in" className="sr-only">City or town</label>
                            <input
                              id="onboarding-city-in"
                              type="text"
                              required
                              value={city}
                              onChange={(e) => handleCityChange(e.target.value)}
                              placeholder="City or town"
                              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                            />
                          </div>
                          <div>
                            <label htmlFor="onboarding-state-in" className="sr-only">State</label>
                            <select
                              id="onboarding-state-in"
                              value={state}
                              onChange={(e) => setState(e.target.value)}
                              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                            >
                              {INDIAN_STATES.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs text-slate-500 mr-1">Popular:</span>
                          {POPULAR_INDIAN_CITIES.map((c) => {
                            const active = city.toLowerCase() === c.city.toLowerCase() && state === c.state;
                            return (
                              <button
                                key={c.city}
                                type="button"
                                onClick={() => handleSelectCityPreset(c.city, c.state)}
                                data-testid={`city-chip-${c.city.toLowerCase()}`}
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#EFF6FF] text-[#0052FF]'
                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                                }`}
                              >
                                {c.city}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {region === 'UK' && (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            required
                            value={city}
                            onChange={(e) => handleCityChange(e.target.value)}
                            placeholder="City or town (e.g. London)"
                            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                          />
                          <select
                            value={state}
                            onChange={(e) => setState(e.target.value)}
                            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                          >
                            {UK_REGIONS.map((reg) => (
                              <option key={reg} value={reg}>{reg}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs text-slate-500 mr-1">Popular:</span>
                          {POPULAR_UK_CITIES.map((c) => {
                            const active = city.toLowerCase() === c.city.toLowerCase();
                            return (
                              <button
                                key={c.city}
                                type="button"
                                onClick={() => handleSelectCityPreset(c.city, c.region)}
                                data-testid={`city-chip-${c.city.toLowerCase()}`}
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#EFF6FF] text-[#0052FF]'
                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                                }`}
                              >
                                {c.city}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {region === 'US' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          required
                          value={city}
                          onChange={(e) => handleCityChange(e.target.value)}
                          placeholder="City (e.g. New York, Austin)"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                        />
                        <select
                          value={state}
                          onChange={(e) => setState(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                        >
                          {US_STATES.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {region === 'EU' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          required
                          value={city}
                          onChange={(e) => handleCityChange(e.target.value)}
                          placeholder="City (e.g. Berlin, Paris)"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                        />
                        <select
                          value={country}
                          onChange={(e) => handleSelectEuCountry(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                        >
                          {EU_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {region === 'OTHER' && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          type="text"
                          required
                          value={city}
                          onChange={(e) => handleCityChange(e.target.value)}
                          placeholder="City"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                        />
                        <input
                          type="text"
                          value={customState}
                          onChange={(e) => setCustomState(e.target.value)}
                          placeholder="State / Region"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                        />
                        <input
                          type="text"
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                          placeholder="Country"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                        />
                      </div>
                    )}

                    <div>
                      <button
                        type="button"
                        onClick={() => setShowAddressAccordion((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        {showAddressAccordion ? <ChevronUp size={14} strokeWidth={1.75} /> : <ChevronDown size={14} strokeWidth={1.75} />}
                        <span>Add street or pickup address (optional)</span>
                      </button>
                      {showAddressAccordion && (
                        <input
                          type="text"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Shop number, street, or high street area"
                          className="mt-2 w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                        />
                      )}
                    </div>
                  </section>

                  {/* SECTION: Payments */}
                  <section aria-labelledby="setup-payments-heading" className="pt-7 border-t border-slate-100 space-y-4">
                    <div className="flex items-baseline justify-between gap-2 flex-wrap">
                      <h2 id="setup-payments-heading" className="text-base font-semibold text-slate-900">
                        Payments
                      </h2>
                      <span className="text-xs text-slate-600">
                        Optional now · 0% FeraSetu fee
                      </span>
                    </div>

                    {/* Flat method tabs (nav-rule.md compliant) */}
                    <div
                      role="tablist"
                      aria-label="Payment method"
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                    >
                      {paymentOptions.map((opt) => {
                        const Icon = opt.icon;
                        const isSelected = paymentMethod === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            onClick={() => setPaymentMethod(opt.id)}
                            data-testid={`payment-method-${opt.id}`}
                            className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[#0052FF] bg-[#EFF6FF] text-[#0052FF]'
                                : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-1.5">
                              <Icon size={15} strokeWidth={1.75} className="shrink-0" />
                              <span className="text-xs font-semibold">{opt.label}</span>
                            </span>
                            <span className="block text-[12px] text-slate-600 mt-0.5 leading-tight">
                              {opt.sub}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Borderless surface shift (no nested bordered card) */}
                    <div className="bg-slate-50 rounded-xl p-4 space-y-3">
                      {paymentMethod === 'upi' && (
                        <div>
                          <label htmlFor="onboarding-upi-id" className="block text-sm font-medium text-slate-900 mb-1.5">
                            UPI ID
                          </label>
                          <input
                            id="onboarding-upi-id"
                            type="text"
                            value={upiId}
                            onChange={(e) => {
                              setUpiId(e.target.value);
                              setPaymentTouched(true);
                            }}
                            placeholder="shopname@okhdfcbank or 9876543210@paytm"
                            className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border bg-white text-sm text-slate-900 outline-none transition-colors ${
                              paymentTouched && upiId.trim().length > 0 && !isValidUpiId(upiId.trim())
                                ? 'border-rose-400 focus:ring-2 focus:ring-rose-200'
                                : upiId.trim() && isValidUpiId(upiId.trim())
                                ? 'border-emerald-400 focus:ring-2 focus:ring-emerald-100'
                                : 'border-slate-300 focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20'
                            }`}
                          />
                          {paymentTouched && upiId.trim().length > 0 && !isValidUpiId(upiId.trim()) ? (
                            <p className="mt-1.5 text-xs text-rose-600 flex items-center gap-1">
                              <AlertCircle size={13} strokeWidth={1.75} />
                              Include "@" like yourname@okhdfcbank.
                            </p>
                          ) : (
                            <p className="mt-1.5 text-xs text-slate-600">
                              Payments go directly to your bank. Leave blank to add later.
                            </p>
                          )}
                        </div>
                      )}

                      {paymentMethod === 'razorpay' && (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label htmlFor="onboarding-rzp-id" className="block text-xs font-medium text-slate-800 mb-1">
                                Razorpay Key ID
                              </label>
                              <input
                                id="onboarding-rzp-id"
                                type="text"
                                value={razorpayKeyId}
                                onChange={(e) => setRazorpayKeyId(e.target.value)}
                                placeholder="rzp_live_..."
                                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-['JetBrains_Mono',monospace] text-slate-900 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                              />
                            </div>
                            <div>
                              <label htmlFor="onboarding-rzp-secret" className="block text-xs font-medium text-slate-800 mb-1">
                                Razorpay Key Secret
                              </label>
                              <input
                                id="onboarding-rzp-secret"
                                type="password"
                                value={razorpayKeySecret}
                                onChange={(e) => setRazorpayKeySecret(e.target.value)}
                                placeholder="Key secret"
                                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-['JetBrains_Mono',monospace] text-slate-900 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                              />
                            </div>
                          </div>
                          <p className="text-xs text-slate-600 flex items-start gap-1.5">
                            <Lock size={13} strokeWidth={1.75} className="shrink-0 mt-0.5 text-slate-500" />
                            <span>Secret keys are never returned to your browser. Leave blank to connect later.</span>
                          </p>
                        </div>
                      )}

                      {paymentMethod === 'stripe' && (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label htmlFor="onboarding-stripe-pk" className="block text-xs font-medium text-slate-800 mb-1">
                                Stripe Publishable Key
                              </label>
                              <input
                                id="onboarding-stripe-pk"
                                type="text"
                                value={stripePublishableKey}
                                onChange={(e) => setStripePublishableKey(e.target.value)}
                                placeholder="pk_live_..."
                                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-['JetBrains_Mono',monospace] text-slate-900 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                              />
                            </div>
                            <div>
                              <label htmlFor="onboarding-stripe-sk" className="block text-xs font-medium text-slate-800 mb-1">
                                Stripe Secret Key
                              </label>
                              <input
                                id="onboarding-stripe-sk"
                                type="password"
                                value={stripeSecretKey}
                                onChange={(e) => setStripeSecretKey(e.target.value)}
                                placeholder="sk_live_..."
                                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-['JetBrains_Mono',monospace] text-slate-900 outline-none focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20"
                              />
                            </div>
                          </div>
                          <p className="text-xs text-slate-600 flex items-start gap-1.5">
                            <Lock size={13} strokeWidth={1.75} className="shrink-0 mt-0.5 text-slate-500" />
                            <span>Accept cards and wallets directly to your Stripe account. Leave blank to connect later.</span>
                          </p>
                        </div>
                      )}

                      {paymentMethod === 'cod' && (
                        <p className="text-xs text-slate-700 leading-relaxed">
                          Start taking cash sales and Cash on Delivery orders right away. Add UPI, Razorpay, or Stripe anytime inside Payments.
                        </p>
                      )}

                      <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={acceptCod}
                          onChange={(e) => setAcceptCod(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300 text-[#0052FF] focus:ring-[#0052FF]"
                        />
                        <span className="text-xs font-medium text-slate-800">
                          Also accept cash at counter &amp; Cash on Delivery
                        </span>
                      </label>
                    </div>
                  </section>

                  {/* Submit Action */}
                  <div className="pt-2 space-y-3">
                    <Button
                      type="submit"
                      size="lg"
                      disabled={submitting}
                      className="w-full"
                    >
                      {submitting ? (
                        <>
                          <span className="h-4 w-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                          <span>Creating your shop...</span>
                        </>
                      ) : (
                        <>
                          <span>Launch my shop</span>
                          <ArrowRight size={18} strokeWidth={2} />
                        </>
                      )}
                    </Button>

                    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck size={14} strokeWidth={1.75} className="text-emerald-600" />
                        0% commission
                      </span>
                      <span>Direct customer payments</span>
                      <span>Edit anytime</span>
                    </div>
                  </div>
                </form>
              </div>

              {/* RIGHT: Live Storefront Preview (honest, zero fake metrics) */}
              <aside aria-label="Storefront preview" className="lg:col-span-5 lg:sticky lg:top-8 space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
                  {/* Mock Browser Bar */}
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center gap-2.5">
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    </div>
                    <div className="flex-1 min-w-0 bg-white rounded-lg px-2.5 py-1 text-xs text-slate-600 truncate flex items-center gap-1.5 border border-slate-200/70">
                      <Lock size={11} strokeWidth={1.75} className="text-slate-400 shrink-0" />
                      <span className="truncate font-medium text-slate-700">
                        {suggestedSlug}.ferasetu.store
                      </span>
                    </div>
                  </div>

                  {/* Storefront Summary */}
                  <div className="p-6 space-y-5">
                    <div className="flex items-center gap-3.5">
                      <img
                        src={effectiveAvatar}
                        alt=""
                        className="w-12 h-12 rounded-xl object-cover bg-slate-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-['Plus_Jakarta_Sans',Inter,system-ui,sans-serif] text-base font-bold text-slate-900 truncate">
                          {shopName.trim() || 'Your shop name'}
                        </p>
                        <p className="text-xs text-slate-600 flex items-center gap-1.5 mt-0.5 truncate">
                          <SelectedCatIcon size={13} strokeWidth={1.75} className="shrink-0 text-slate-500" />
                          <span className="truncate">{selectedCatMeta.name}</span>
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-4 space-y-3 text-sm">
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-600">Language</span>
                        <span dir={selectedLanguageObj.direction} className="font-medium text-slate-900 text-right truncate">
                          {selectedLanguageObj.nativeName}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-600">Location</span>
                        <span className="font-medium text-slate-900 text-right truncate">
                          {city.trim() || '—'}, {country}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-600">Currency</span>
                        <span className="font-medium text-slate-900 tabular-nums">
                          {activeRegionMeta.symbol} {activeRegionMeta.currency}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-slate-600">Payments</span>
                        <span className="font-medium text-slate-900 text-right truncate">
                          {paymentMethod === 'upi'
                            ? 'UPI'
                            : paymentMethod === 'razorpay'
                            ? 'Razorpay'
                            : paymentMethod === 'stripe'
                            ? 'Stripe'
                            : 'Cash'}
                          {acceptCod && paymentMethod !== 'cod' ? ' + Cash' : ''}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4 space-y-2">
                      <p className="text-xs font-medium text-slate-800">
                        Included with your storefront
                      </p>
                      <ul className="space-y-1.5 text-xs text-slate-600">
                        <li className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2} className="text-emerald-600 shrink-0" />
                          <span>Direct orders on your own .ferasetu.store link</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2} className="text-emerald-600 shrink-0" />
                          <span>All 22 Indian languages, 24 EU languages, and English (US &amp; UK)</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check size={14} strokeWidth={2} className="text-emerald-600 shrink-0" />
                          <span>Counter billing, WhatsApp sharing, and 0% commission</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 px-1 leading-relaxed">
                  Preview updates live as you fill out the form. You can design your storefront layout and add products after launching.
                </p>
              </aside>
            </div>
          )}

          {/* STEP 2: Confirmation */}
          {step === 2 && createdData && (
            <div className="max-w-[560px] mx-auto bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] p-6 sm:p-9 space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={24} strokeWidth={1.75} />
                </div>
                <div>
                  <h1 className="font-['Plus_Jakarta_Sans',Inter,system-ui,sans-serif] text-2xl font-bold text-slate-900 tracking-tight">
                    Your shop is live
                  </h1>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    <span className="font-semibold text-slate-900">
                      {createdData.organization?.name || shopName}
                    </span>{' '}
                    is ready to take orders with 0% commission.
                  </p>
                </div>
              </div>

              {/* Store URL */}
              <div className="bg-slate-50 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>Live store link</span>
                  <span className="text-emerald-700 font-semibold">Online</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white rounded-lg px-3 py-2 border border-slate-200">
                  <span className="text-sm font-semibold text-[#0052FF] truncate">
                    {createdData.store_url}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleCopyStoreLink}
                    >
                      {copiedLink ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                      <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                    </Button>
                    <Button asChild variant="secondary" size="sm">
                      <a href={createdData.store_url} target="_blank" rel="noopener noreferrer">
                        <span>Visit</span>
                        <ExternalLink size={14} />
                      </a>
                    </Button>
                  </div>
                </div>
              </div>

              {/* Summary Rows */}
              <dl className="divide-y divide-slate-100 text-sm">
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-600">Language</dt>
                  <dd className="font-medium text-slate-900 text-right">{createdData.language_label}</dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-600">Region</dt>
                  <dd className="font-medium text-slate-900 text-right tabular-nums">{createdData.region_summary}</dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-600">Payments</dt>
                  <dd className="font-medium text-slate-900 text-right">{createdData.payment_summary}</dd>
                </div>
              </dl>

              {/* WhatsApp Share */}
              <div className="bg-emerald-50/70 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-emerald-950">Share on WhatsApp</p>
                  <p className="text-xs text-emerald-800 mt-0.5">Send your store link to customers or post it to Status.</p>
                </div>
                <Button asChild variant="whatsapp" size="sm" className="w-full sm:w-auto shrink-0">
                  <a
                    href={`https://api.whatsapp.com/send?text=${whatsappShareText}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Share2 size={14} strokeWidth={1.75} />
                    <span>Share link</span>
                  </a>
                </Button>
              </div>

              {/* Next Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <Button
                  type="button"
                  size="lg"
                  onClick={() => navigate('/dashboard', { replace: true })}
                >
                  <span>Go to dashboard</span>
                  <ArrowRight size={16} strokeWidth={2} />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => navigate('/ferasetu-ai?canvas=1', { replace: true })}
                >
                  <span>Customize design</span>
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>
    </>
  );
}
