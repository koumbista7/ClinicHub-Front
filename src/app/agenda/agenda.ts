import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  CdkDragDrop,
  DragDropModule,
  moveItemInArray
} from '@angular/cdk/drag-drop';


interface Appointment {
  time: string;
  patient: string;
  reason: string;
  status: string;
}


@Component({
  selector: 'app-agenda',
  standalone: true,
  imports: [
    CommonModule,
    DragDropModule
  ],
  templateUrl: './agenda.html',
  styleUrls: ['./agenda.css']
})
export class Agenda {


  viewMode = 'jour';



  appointments: Appointment[] = [

    {
      time: '08:30',
      patient: 'Patient A',
      reason: 'Consultation générale',
      status: 'Confirmé'
    },

    {
      time: '10:00',
      patient: 'Patient B',
      reason: 'Contrôle médical',
      status: 'Confirmé'
    },

    {
      time: '11:30',
      patient: 'Patient C',
      reason: 'Suivi traitement',
      status: 'En attente'
    },

    {
      time: '14:00',
      patient: 'Patient D',
      reason: 'Résultats examens',
      status: 'Confirmé'
    }

  ];



  blockedSlots = [
    '12:00 - Pause déjeuner',
    '15:30 - Réunion médicale'
  ];




  changeView(view:string){

    this.viewMode = view;

  }




  createAppointment(){

    console.log('Créer un nouveau rendez-vous');

  }





  drop(event: CdkDragDrop<Appointment[]>) {


    moveItemInArray(
      this.appointments,
      event.previousIndex,
      event.currentIndex
    );


  }


}