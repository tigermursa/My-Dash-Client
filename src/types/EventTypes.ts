export interface CreateEvent {
  userId: string;
  eventName: string;
  eventDate: string;
  dayLeft?: number;
}

export interface DateEvent {
  _id?: string;
  userId: string;
  eventName: string;
  eventDate: string;
  dayLeft?: number;
}
