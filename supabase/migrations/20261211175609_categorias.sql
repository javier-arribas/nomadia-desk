-- Las cuatro categorías de soporte de Nomadia, con la descripción del enunciado.
--
-- Son datos de referencia que la aplicación necesita para funcionar, por eso van
-- en una migración (se aplican en todos los entornos) y no en seed.sql (que solo
-- se ejecuta en local).
--
-- Los ids coinciden con los valores que devuelve el clasificador.
-- El responsable (owner_id) se asigna al crear los usuarios de demostración
-- (scripts/seed-users.ts), porque los usuarios de Auth no existen todavía.

insert into public.categories (id, name, description, sort_order) values
  (
    'reservas',
    'Reservas y modificaciones',
    'Crear, modificar, cancelar o confirmar una reserva antes del viaje: fechas, nombres, ocupación, régimen, peticiones especiales, bonos, grupos.',
    1
  ),
  (
    'facturacion',
    'Facturación y pagos',
    'Facturas, cargos, reembolsos, extractos, comisiones, crédito y forma de pago.',
    2
  ),
  (
    'incidencias',
    'Incidencias en destino',
    'Fallos del servicio prestado por el proveedor, durante el viaje o después: el hotel no tiene la reserva, overbooking, habitación distinta a la contratada, traslado que no aparece, reclamaciones por la estancia.',
    3
  ),
  (
    'tecnico',
    'Acceso y soporte técnico',
    'Problemas con la plataforma: acceso al portal, usuarios y permisos, errores del portal o de la API, credenciales e integraciones.',
    4
  )
on conflict (id) do nothing;
