import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterOutlet } from '@angular/router';


@Component({
  selector: 'app-dashbord',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet
  ],
  templateUrl: './dashbord.html',
  styleUrls: ['./dashbord.css']
})


export class Dashbord {


  constructor(
    private router: Router
  ){}



  // =========================
  // UTILISATEUR
  // =========================

  userName = '';

  userInitials = 'DK';

  userRole = 'Médecin généraliste';

  notificationCount = 0;

  currentDate = new Date().toLocaleDateString('fr-FR');





  // =========================
  // SIDEBAR
  // =========================

  sidebarVisible = true;


  activeMenu = 'Tableau de bord';



  toggleSidebar(){

    this.sidebarVisible = !this.sidebarVisible;

  }




  selectMenu(menu:string){


    this.activeMenu = menu;



    switch(menu){


      case 'Agenda':

        this.router.navigate([
          '/dashboard/agenda'
        ]);

      break;



      case 'Tableau de bord':

        this.router.navigate([
          '/dashboard'
        ]);

      break;



      default:

        console.log(menu);

    }



  }





  logout(){

    this.router.navigate(['/login']);

  }







  // =========================
  // MENU DOCTEUR
  // =========================


  menuDoctor = [

    {
      icon:'🏠',
      label:'Tableau de bord'
    },


    {
      icon:'📅',
      label:'Agenda'
    },


    {
      icon:'👥',
      label:'Patients'
    },


    {
      icon:'🩺',
      label:'Consultations'
    },


    {
      icon:'💊',
      label:'Prescriptions'
    },


    {
      icon:'🧪',
      label:'Examens'
    },


    {
      icon:'📂',
      label:'Documents'
    },


    {
      icon:'🔔',
      label:'Notifications',
      badge:0
    }

  ];







  // =========================
  // AUTRES
  // =========================


  menuOther = [


    {
      icon:'👤',
      label:'Mon profil'
    },


    {
      icon:'⚙️',
      label:'Paramètres'
    },


    {
      icon:'❓',
      label:'Aide & Support'
    }


  ];








  // =========================
  // DASHBOARD
  // =========================


  overviewCards=[


    {
      icon:'📅',
      label:'Rendez-vous du jour',
      value:0,
      sub:''
    },


    {
      icon:'👥',
      label:'Patients suivis',
      value:0,
      sub:''
    },


    {
      icon:'🩺',
      label:'Consultations',
      value:0,
      sub:''
    },


    {
      icon:'🧪',
      label:'Examens en attente',
      value:0,
      sub:''
    }


  ];





  appointments:any[]=[];





  stats=[


    {
      label:'Consultations',
      value:0,
      percent:''
    },


    {
      label:'Patients',
      value:0,
      percent:''
    },


    {
      label:'Prescriptions',
      value:0,
      percent:''
    }


  ];





  totalActivity=0;






  reminders=[

    {
      title:'',
      subtitle:''
    }

  ];



}