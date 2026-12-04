export interface QrPointForm {
    wing_id: number | null;
    name: string;
    code: string;
    description: string;
    sequence_number: string;
    latitude: string;
    longitude: string;
    geofence_radius: string;
    reason: string;
    is_active: boolean;
}
