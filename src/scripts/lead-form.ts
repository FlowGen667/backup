/**
 * Vanilla JS lead-form module — Dynamis Lanzadores.
 * Port of the Framer LeadForm component (no React dependency).
 *
 * Loads intl-tel-input lazily on first focus (preserves PageSpeed).
 */

const ITI_VERSION = '25.3.1';
const ITI_CSS = `https://cdn.jsdelivr.net/npm/intl-tel-input@${ITI_VERSION}/build/css/intlTelInput.css`;
const ITI_JS = `https://cdn.jsdelivr.net/npm/intl-tel-input@${ITI_VERSION}/build/js/intlTelInput.min.js`;
const ITI_UTILS = `https://cdn.jsdelivr.net/npm/intl-tel-input@${ITI_VERSION}/build/js/utils.js`;

declare global {
  interface Window {
    intlTelInput?: (el: HTMLInputElement, opts: unknown) => IntlTelInputInstance;
    dataLayer?: Array<Record<string, unknown>>;
  }
}

interface IntlTelInputInstance {
  getSelectedCountryData(): { dialCode?: string; iso2?: string };
}

const loadedStyles = new Set<string>();
const loadedScripts = new Map<string, Promise<void>>();

function loadStyle(href: string): void {
  if (loadedStyles.has(href)) return;
  if (document.querySelector(`link[href="${href}"]`)) {
    loadedStyles.add(href);
    return;
  }
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
  loadedStyles.add(href);
}

function loadScript(src: string): Promise<void> {
  const cached = loadedScripts.get(src);
  if (cached) return cached;
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
  if (existing) {
    const p = Promise.resolve();
    loadedScripts.set(src, p);
    return p;
  }
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
  loadedScripts.set(src, promise);
  return promise;
}

const normalizePhone = (value: string): string =>
  (value || '').replace(/\D/g, '').slice(0, 15);

const isValidName = (value: string): boolean => value.trim().length >= 2;

const isValidEmail = (value: string): boolean => {
  const v = (value || '').trim();
  if (!v || v.includes(' ') || !v.includes('@')) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
};

const isValidPhone = (value: string): boolean => {
  const phone = normalizePhone(value);
  if (!phone) return false;
  if (phone.length < 8 || phone.length > 15) return false;
  if (/^(\d)\1+$/.test(phone)) return false;
  return true;
};

function getTrackingParams(): Record<string, string | null> {
  const params = new URLSearchParams(window.location.search);
  return {
    utm_source: params.get('utm_source'),
    utm_campaign: params.get('utm_campaign'),
    utm_medium: params.get('utm_medium'),
    utm_content: params.get('utm_content'),
    utm_term: params.get('utm_term'),
    src: params.get('src'),
    sck: params.get('sck'),
  };
}

export function initLeadForm(selector: string): void {
  const form = document.querySelector<HTMLFormElement>(selector);
  if (!form) return;

  const redirectUrl = form.dataset.redirect || '/';
  const funnelId = Number(form.dataset.funnelId || 1);
  const showProfile = form.dataset.profile !== 'off';

  const nameInput = form.querySelector<HTMLInputElement>('#name')!;
  const emailInput = form.querySelector<HTMLInputElement>('#email')!;
  const phoneInput = form.querySelector<HTMLInputElement>('#phone')!;
  const profileTrigger = form.querySelector<HTMLButtonElement>('#profile-trigger');
  const profileMenu = form.querySelector<HTMLUListElement>('#profile-menu');
  const profileLabel = form.querySelector<HTMLSpanElement>('#profile-label');
  const profileError = form.querySelector<HTMLParagraphElement>('#profile-error');
  const profileValue = form.querySelector<HTMLInputElement>('#profile-value');
  const submitBtn = form.querySelector<HTMLButtonElement>('#lead-submit')!;
  const btnLabel = submitBtn.querySelector<HTMLSpanElement>('.btn-label')!;
  const btnSpinner = submitBtn.querySelector<SVGElement>('.btn-spinner')!;
  const profileWrap = form.querySelector<HTMLDivElement>('#profile-wrap');

  // Phone formatter: only digits, max 15
  phoneInput.addEventListener('input', () => {
    phoneInput.value = normalizePhone(phoneInput.value);
  });

  // Lazy-load intl-tel-input on first phone focus
  let itiInstance: IntlTelInputInstance | null = null;
  let itiLoading = false;

  const ensureIti = async (): Promise<IntlTelInputInstance | null> => {
    if (itiInstance || itiLoading) return itiInstance;
    itiLoading = true;
    loadStyle(ITI_CSS);
    try {
      await loadScript(ITI_JS);
      if (!window.intlTelInput) return null;
      itiInstance = window.intlTelInput(phoneInput, {
        separateDialCode: true,
        initialCountry: 'co',
        preferredCountries: ['co'],
        utilsScript: ITI_UTILS,
      });
    } catch {
      itiInstance = null;
    } finally {
      itiLoading = false;
    }
    return itiInstance;
  };

  phoneInput.addEventListener('focus', ensureIti, { once: true });

  // Also load lazily after page idle so the flag is visible quickly without blocking LCP
  const triggerIdle = (cb: () => void) => {
    if ('requestIdleCallback' in window) {
      (window as unknown as { requestIdleCallback: (cb: () => void, o: { timeout: number }) => void })
        .requestIdleCallback(cb, { timeout: 4000 });
    } else {
      setTimeout(cb, 2000);
    }
  };
  triggerIdle(() => { void ensureIti(); });

  // Profile dropdown
  if (showProfile && profileTrigger && profileMenu && profileLabel && profileValue) {
    const closeMenu = () => {
      profileMenu.hidden = true;
      profileTrigger.setAttribute('aria-expanded', 'false');
    };
    const openMenu = () => {
      profileMenu.hidden = false;
      profileTrigger.setAttribute('aria-expanded', 'true');
    };

    profileTrigger.addEventListener('click', (e) => {
      e.preventDefault();
      if (profileMenu.hidden) openMenu();
      else closeMenu();
    });

    profileMenu.querySelectorAll<HTMLLIElement>('li[role="option"]').forEach((li) => {
      const select = () => {
        const value = li.dataset.value || '';
        profileValue.value = value;
        profileLabel.textContent = value;
        profileLabel.classList.add('selected');
        if (profileError) profileError.hidden = true;
        profileWrap?.classList.remove('has-error');
        closeMenu();
      };
      li.addEventListener('click', select);
      li.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          select();
        }
      });
    });

    document.addEventListener('click', (e) => {
      if (!profileWrap?.contains(e.target as Node)) closeMenu();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
    });
  }

  const setSubmitting = (state: boolean) => {
    submitBtn.disabled = state;
    if (state) {
      btnLabel.textContent = 'Enviando tus datos...';
      btnSpinner.removeAttribute('hidden');
      submitBtn.classList.add('is-loading');
    } else {
      btnLabel.textContent = 'Entrar a la lista de espera';
      btnSpinner.setAttribute('hidden', '');
      submitBtn.classList.remove('is-loading');
    }
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitBtn.disabled) return;

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const phone = normalizePhone(phoneInput.value);
    const profile = profileValue?.value || '';

    if (!isValidName(name)) {
      alert('Digite um nome válido.');
      nameInput.focus();
      return;
    }
    if (!isValidEmail(email)) {
      alert('Digite um e-mail válido.');
      emailInput.focus();
      return;
    }
    if (!isValidPhone(phone)) {
      alert('Digite um número de telefone válido.');
      phoneInput.focus();
      return;
    }
    if (showProfile && (!profile || profile.trim() === '')) {
      profileWrap?.classList.add('has-error');
      if (profileError) profileError.hidden = false;
      profileWrap?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);

    // Ensure ITI loaded so we can get dial code
    await ensureIti();
    const ddi = itiInstance?.getSelectedCountryData().dialCode || '';

    const tracking = getTrackingParams();

    const payload = {
      funnel_id: funnelId,
      name,
      email,
      phone,
      ddi,
      profile,
      page: window.location.href,
      device: navigator.userAgent,
      datetime: new Date().toISOString(),
      ...tracking,
    };

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'lead_submit', ...payload });

    // Redirect (entrega via GTM/dataLayer + redirect)
    window.location.href = redirectUrl;
  });
}
