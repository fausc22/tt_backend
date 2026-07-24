import {Router} from 'express';import {authenticateTenant} from '../../middlewares/tenantAuth';import {requireTenantMatch} from '../../middlewares/requireTenantMatch';import {gerenteOnly} from '../../middlewares/tenantRoles';import * as c from '../../controllers/tenant/landingController';
const r=Router();r.use(authenticateTenant,requireTenantMatch,gerenteOnly);r.get('/',c.list);r.put('/sections',c.saveSection);r.delete('/sections/:id',c.deleteSection);r.put('/locations',c.saveLocation);r.delete('/locations/:id',c.deleteLocation);export default r;

