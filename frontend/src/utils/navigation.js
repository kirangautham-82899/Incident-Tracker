import { useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

/**
 * Goes back inside the app. When this is the first page of the visit (a shared
 * link, a new tab) there is nothing to go back to, so it opens `fallback`.
 */
export const useGoBack = (fallback = '/dashboard') => {
    const navigate = useNavigate();
    return useCallback(() => {
        if (window.history.state?.idx > 0) navigate(-1);
        else navigate(fallback, { replace: true });
    }, [navigate, fallback]);
};

/**
 * Keeps the open incident in the address bar (?incident=id), so the browser's
 * Back button closes the side sheet instead of leaving the page.
 */
export const useIncidentSheet = () => {
    const [params, setParams] = useSearchParams();
    const navigate = useNavigate();
    const { state } = useLocation();
    const openId = params.get('incident');

    const open = useCallback((id) => {
        setParams(prev => {
            const next = new URLSearchParams(prev);
            next.set('incident', id);
            return next;
        }, { state: { sheet: true } });
    }, [setParams]);

    const close = useCallback(() => {
        if (state?.sheet && window.history.state?.idx > 0) {
            navigate(-1);
            return;
        }
        setParams(prev => {
            const next = new URLSearchParams(prev);
            next.delete('incident');
            return next;
        }, { replace: true });
    }, [state, navigate, setParams]);

    return { openId, open, close };
};
