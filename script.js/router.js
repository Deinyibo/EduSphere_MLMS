/**
 * EduSphere simple router.
 */

(function (global) {
  'use strict';

  const Router = {
    current: 'dashboard',
    params: {},
    handlers: {},

    register(routes) {
      this.handlers = routes;
    },

    go(route, params = {}) {
      this.current = route;
      this.params = params;
      if (this.handlers[route]) this.handlers[route](params);
      document.dispatchEvent(new CustomEvent('routechange', { detail: { route, params } }));
    },

    on(name, fn) {
      this.handlers[name] = fn;
    }
  };

  global.ERouter = Router;
})(window);
