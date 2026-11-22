export type Point={lat:number;lng:number};
export type Space='indoor'|'outdoor'|'mixed'|'unknown';
export type Status='recommended'|'closed'|'weather'|'unknown';
export type Schedule={basis?:'published';published?:{weekday:string;weekend:string;extra:string};weekly:Record<string,string[]>;exceptions:Record<string,string[]|null>;holidays:Record<string,boolean>|null;holidayIntervals:string[]|null;season:{from:string;to:string}|null;validFrom:string;validTo:string;publicAccess:boolean|null;conflict:boolean};
export type Facility={officialBoundaryVerified?:boolean;id:string;name:string;address:string;district:string;type:string;sports:string[];point:Point|null;space:Space;sportSpaces:Record<string,Space>;schedule:Schedule|null;hoursRaw:string;fee:string|null;phone:string|null;photo:string|null;photoSource:string|null;url:string|null;source:string;checkedAt:string|null;quality:string[];synthetic?:boolean};
export type EnvironmentReading={value:number;observedAt:string;source:string};
export type Weather={environment?:{pm10:EnvironmentReading|null;uv:EnvironmentReading|null};windSpeed?:number|null;thermalBasis?:'summer'|'winter'|'air';temperature:number|null;humidity:number|null;apparent:number|null;pty:number|null;rain:number|null;rainTrace?:boolean;unavailable?:boolean;observedAt:string;receivedAt:string;synthetic:boolean;formula:string};
export type Result={facility:Facility;distance:number|null;status:Status;reasons:string[];eligibleSports:string[];weather:Weather|null};
