import type {Request,Response,NextFunction} from 'express';
import * as repo from '../../repositories/tenant/landingRepository';
export async function getLanding(_req:Request,res:Response,next:NextFunction){try{
  const [sections,locations,reviews]=await Promise.all([repo.list(true),repo.listLocations(true),repo.listPublishedReviews()]);
  res.json({success:true,data:{sections:sections.map(s=>({id:s.id,key:s.clave,type:s.tipo,title:s.titulo,variant:s.variante,
    content:s.contenido_json,order:s.orden})),locations:locations.map(l=>({
      id:l.id,nombre:l.nombre,direccion:l.direccion,lat:l.lat==null?null:Number(l.lat),
      lng:l.lng==null?null:Number(l.lng),telefono:l.telefono,horariosTexto:l.horarios_texto,
      esPrincipal:Boolean(l.es_principal),orden:l.orden,
    })),reviews:reviews.map(r=>({
      id:r.id,puntuacion:r.puntuacion,comentario:r.comentario,respuestaLocal:r.respuesta_local,
      clienteNombre:r.cliente_nombre,profesionalNombre:r.profesional_nombre,
      createdAt:new Date(r.created_at).toISOString(),
    }))}});
}catch(e){next(e)}}

