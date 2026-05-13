(function(RG) {
    const _listeners = {};

    RG.EventBus = {
        on(event, fn) {
            if (!_listeners[event]) _listeners[event] = [];
            _listeners[event].push(fn);
        },

        off(event, fn) {
            if (!_listeners[event]) return;
            _listeners[event] = _listeners[event].filter(f => f !== fn);
        },

        emit(event, data) {
            if (!_listeners[event]) return;
            // copy to avoid mutation during iteration
            const fns = [..._listeners[event]];
            for (const fn of fns) {
                try { fn(data); }
                catch (e) { console.error('[EventBus] Error in handler for', event, e); }
            }
        },

        // Remove all listeners for an event (useful when changing floors/states)
        clear(event) {
            if (event) delete _listeners[event];
            else Object.keys(_listeners).forEach(k => delete _listeners[k]);
        }
    };
})(window.RG);
